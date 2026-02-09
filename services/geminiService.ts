
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction } from "../types";

export const generateFinancialInsight = async (transactions: Transaction[], accountType: string, profileName: string = 'User'): Promise<string> => {
  if (!process.env.API_KEY) {
    return "API Key is missing. Please check your configuration.";
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const recentTransactions = transactions.slice(0, 50).map(t => 
    `- ${t.date}: ${t.type.toUpperCase()} - ${t.category} (${t.description || 'No desc'}): ${t.amount}`
  ).join('\n');

  const roleDescription = accountType === 'monk' 
    ? "a strict and wise financial advisor for a Buddhist Monk, focusing on Vinaya (discipline)."
    : accountType === 'shop'
    ? "a savvy business consultant helping a small shop owner optimize profits."
    : "a friendly, practical, and encouraging personal financial planner.";

  const prompt = `
    You are ${roleDescription}
    You are analyzing the financial data for a specific user named "${profileName}".
    
    Data Context:
    - User Type: ${accountType}
    - Name: ${profileName}
    - Recent Transactions (Last 50 items):
    ${recentTransactions}

    Task:
    1. Greeting the user by name "${profileName}" in Thai.
    2. Provide a concise summary of their spending/income habits based ONLY on the data provided above.
    3. Give 1 specific actionable advice in Thai language (ภาษาไทย).
    
    Constraints:
    - Do not invent data.
    - If data is empty, say "ยังไม่มีข้อมูลรายการบัญชีเพียงพอสำหรับการวิเคราะห์".
    - Keep it short, encouraging, and professional.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
    });
    return response.text || "Unable to generate insights at this time.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "ขออภัย ระบบ AI ขัดข้องชั่วคราว";
  }
};

/**
 * Agentic Query Processor:
 * Analyzes user intent and returns matched IDs + a textual explanation/summary.
 */
export const searchTransactionsWithAI = async (transactions: Transaction[], query: string): Promise<{ids: string[], message?: string}> => {
    if (!process.env.API_KEY) return { ids: [] };
    if (!query.trim()) return { ids: [] };
  
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
    // Send core data context to the Agent
    const dataContext = transactions.slice(0, 150).map(t => 
      `${t.id}|${t.date}|${t.type}|${t.category}|${t.description}|${t.amount}`
    ).join('\n');
  
    const prompt = `
      You are an AI Agentic Accountant for the Naibunchi application.
      
      User Intent Query: "${query}"
      Current System Date: ${new Date().toISOString().split('T')[0]}
  
      Data Context (ID|Date|Type|Category|Description|Amount):
      ${dataContext}
  
      Your Task:
      1. Reason about the user's intent. Are they searching for a category, a specific date range, or asking a question about totals?
      2. Identify the transaction IDs that match this intent.
      3. If the user is asking a specific question (e.g., "How much did I spend on coffee?"), provide a very brief, friendly answer in Thai in the 'message' field.
      
      Example Intent Analysis:
      - "Food expenses last week" -> Filter IDs between specific dates, category "Food". Message: "นี่คือรายการค่าอาหารทั้งหมดในสัปดาห์ที่ผ่านมาครับ"
    `;
  
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ids: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Array of transaction IDs matching the query."
              },
              message: {
                type: Type.STRING,
                description: "A short AI response or summary in Thai."
              }
            },
            required: ["ids"]
          }
        }
      });
      
      const result = JSON.parse(response.text || "{}");
      return {
        ids: result.ids || [],
        message: result.message
      };
    } catch (error) {
      console.error("AI Agentic Error:", error);
      return { ids: [] };
    }
  };
