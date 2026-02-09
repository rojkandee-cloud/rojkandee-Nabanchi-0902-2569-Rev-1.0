import React, { useState } from 'react';
import { GoogleGenAI } from "@google/genai";

interface Props {
  onClose: () => void;
  onNotify: (message: string, type: 'success' | 'error' | 'info') => void;
}

const MarketingVideo: React.FC<Props> = ({ onClose, onNotify }) => {
  const [loading, setLoading] = useState(false);
  const [videoUri, setVideoUri] = useState<string | null>(null);
  const [statusText, setStatusText] = useState('');

  const handleGenerateVideo = async () => {
    // 1. Check/Request API Key for Veo
    const aistudio = (window as any).aistudio;
    if (aistudio) {
        const hasKey = await aistudio.hasSelectedApiKey();
        if (!hasKey) {
            onNotify("กรุณาเลือก API Key (Paid Project) สำหรับสร้างวิดีโอ", "info");
            await aistudio.openSelectKey();
            // Re-check just in case, or let user click again
            return;
        }
    }

    setLoading(true);
    setStatusText('Starting AI Video Generation...');

    try {
        // Must initialize NEW instance to pick up the selected key
        // Note: The key is injected into process.env.API_KEY automatically in this environment
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        
        // Prompt optimized for a financial app intro
        const prompt = "Cinematic 3D intro for a finance app, floating gold coins and glowing green digital graphs, futuristic glass interface, clean white background, high quality, 4k resolution, photorealistic.";

        setStatusText('AI is dreaming up the video (this takes ~1-2 mins)...');

        let operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            prompt: prompt,
            config: {
                numberOfVideos: 1,
                resolution: '1080p',
                aspectRatio: '16:9'
            }
        });

        // Polling loop
        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 5000));
            operation = await ai.operations.getVideosOperation({ operation: operation });
            setStatusText('Rendering frames...');
        }

        const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (uri) {
            // Append Key for fetching
            const fetchUrl = `${uri}&key=${process.env.API_KEY}`;
            const vidResponse = await fetch(fetchUrl);
            const blob = await vidResponse.blob();
            const objectUrl = URL.createObjectURL(blob);
            
            setVideoUri(objectUrl);
            onNotify("สร้างวิดีโอสำเร็จ!", "success");
        } else {
            throw new Error("No video URI returned.");
        }

    } catch (error: any) {
        console.error("Veo Error:", error);
        if (error.message?.includes("Requested entity was not found")) {
            onNotify("API Key Error. Please re-select key.", "error");
            const aistudio = (window as any).aistudio;
            if (aistudio) await aistudio.openSelectKey();
        } else {
            onNotify("เกิดข้อผิดพลาดในการสร้างวิดีโอ", "error");
        }
    } finally {
        setLoading(false);
        setStatusText('');
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-900/80 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-pop-in border border-white/50">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-5 flex justify-between items-center text-white shadow-md">
            <h2 className="text-xl font-bold flex items-center gap-2">
                <i className="fas fa-video"></i>
                AI Video Generator (Veo)
            </h2>
            <button onClick={onClose} className="text-white/80 hover:text-white hover:bg-white/20 rounded-full w-8 h-8 flex items-center justify-center transition-colors">
                <i className="fas fa-times text-lg"></i>
            </button>
        </div>

        <div className="p-8 flex flex-col items-center text-center space-y-6">
            {!videoUri ? (
                <>
                    <div className="w-24 h-24 bg-indigo-100 rounded-full flex items-center justify-center mb-2 animate-pulse">
                        <i className="fas fa-film text-4xl text-indigo-600"></i>
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-gray-800">สร้าง Video Intro สำหรับ YouTube</h3>
                        <p className="text-gray-600 mt-2 max-w-md mx-auto">
                            ใช้พลังของ <strong>Google Veo Model</strong> สร้างวิดีโอพื้นหลังแบบ Cinematic 
                            ในธีม "Future Finance" เพื่อนำไปตัดต่อเป็นไตเติ้ลรายการของคุณ
                        </p>
                        <p className="text-xs text-orange-600 mt-2 bg-orange-50 inline-block px-2 py-1 rounded border border-orange-200">
                            *Requires Paid GCP Project API Key
                        </p>
                    </div>

                    {loading ? (
                        <div className="space-y-3 w-full max-w-xs">
                             <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div className="h-full bg-indigo-500 animate-[width_2s_ease-in-out_infinite]" style={{width: '100%'}}></div>
                             </div>
                             <p className="text-sm font-bold text-indigo-600 animate-pulse">{statusText}</p>
                        </div>
                    ) : (
                        <button 
                            onClick={handleGenerateVideo}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-8 rounded-full shadow-lg transition-all transform hover:scale-105 flex items-center gap-2"
                        >
                            <i className="fas fa-magic"></i> Generate Intro Video
                        </button>
                    )}
                </>
            ) : (
                <div className="w-full space-y-4">
                    <h3 className="text-lg font-bold text-green-700 flex items-center justify-center gap-2">
                        <i className="fas fa-check-circle"></i> Video Generated!
                    </h3>
                    <div className="rounded-xl overflow-hidden shadow-lg border-4 border-indigo-100 bg-black">
                        <video src={videoUri} controls autoPlay loop className="w-full h-auto max-h-[400px]" />
                    </div>
                    <div className="flex justify-center gap-4">
                        <a 
                            href={videoUri} 
                            download="naibunchi-intro.mp4"
                            className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-6 rounded-lg shadow transition-all flex items-center gap-2"
                        >
                            <i className="fas fa-download"></i> Download MP4
                        </a>
                        <button 
                            onClick={() => setVideoUri(null)}
                            className="bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-2 px-6 rounded-lg shadow transition-all"
                        >
                            Create New
                        </button>
                    </div>
                </div>
            )}
        </div>
        
        {/* Footer info */}
        <div className="bg-gray-50 px-6 py-3 text-[10px] text-gray-500 text-center border-t">
            Powered by Google Veo Model (veo-3.1-fast-generate-preview)
        </div>
      </div>
    </div>
  );
};

export default MarketingVideo;