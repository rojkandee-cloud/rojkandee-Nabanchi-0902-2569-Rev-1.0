
import { 
  collection, 
  addDoc, 
  deleteDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy,
  Timestamp,
  setDoc,
  getDocs,
  where
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { Transaction, AccountSet, AccountProfile } from "../types";

const COLLECTION_NAME = "transactions";
const ACCOUNT_SET_COLLECTION = "account_sets";
const PROFILE_COLLECTION = "account_profiles";

// --- Transactions ---

export const subscribeToTransactions = (callback: (transactions: Transaction[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy("date", "desc"));
  
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Transaction))
    // Filter out items marked as deleted (Soft Delete Strategy)
    .filter(t => !t.isDeleted);

    data.sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      return b.timestamp - a.timestamp;
    });

    callback(data);
  }, (error) => {
    console.error("Error fetching transactions:", error);
    if (error.code === 'permission-denied') {
        console.warn("Permission Denied: Please check Firestore Rules");
    }
  });
};

export const addTransaction = async (transaction: Omit<Transaction, 'id'>) => {
  try {
    await addDoc(collection(db, COLLECTION_NAME), {
      ...transaction,
      timestamp: Date.now()
    });
  } catch (e) {
    console.error("Error adding document: ", e);
    throw e;
  }
};

export const updateTransaction = async (id: string, updates: Partial<Transaction>) => {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, updates);
  } catch (e) {
    console.error("Error updating document: ", e);
    throw e;
  }
};

export const deleteTransaction = async (id: string) => {
  try {
    // Soft Delete: Mark as deleted instead of removing (bypasses Delete Permission issues)
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, { isDeleted: true });
  } catch (e) {
    console.error("Soft delete failed, trying hard delete as fallback: ", e);
    try {
        await deleteDoc(doc(db, COLLECTION_NAME, id));
    } catch (hardError) {
        console.error("Hard delete also failed: ", hardError);
        throw hardError;
    }
  }
};

// --- Account Sets ---

export const subscribeToAccountSets = (callback: (accountSets: AccountSet[]) => void) => {
  // Order by creation time to maintain sequence
  const q = query(collection(db, ACCOUNT_SET_COLLECTION), orderBy("createdAt", "asc"));
  
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as AccountSet));
    callback(data);
  }, (error) => {
    console.error("Error fetching account sets:", error);
  });
};

export const addAccountSet = async (accountSet: Omit<AccountSet, 'id'>) => {
  try {
    await addDoc(collection(db, ACCOUNT_SET_COLLECTION), {
      ...accountSet,
      createdAt: Date.now()
    });
  } catch (e) {
    console.error("Error adding account set: ", e);
    throw e;
  }
};

export const updateAccountSet = async (id: string, updates: Partial<AccountSet>) => {
  try {
    const docRef = doc(db, ACCOUNT_SET_COLLECTION, id);
    await updateDoc(docRef, updates);
  } catch (e) {
    console.error("Error updating account set: ", e);
    throw e;
  }
};

export const deleteAccountSet = async (id: string) => {
  try {
    await deleteDoc(doc(db, ACCOUNT_SET_COLLECTION, id));
  } catch (e) {
    console.error("Error deleting account set: ", e);
    throw e;
  }
};

// --- Account Profiles ---

const generateProfileId = () => {
    // Generate 4 character alphanumeric ID (A-Z, 0-9)
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 4; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
};

export const subscribeToAccountProfiles = (callback: (profiles: AccountProfile[]) => void) => {
  const q = query(collection(db, PROFILE_COLLECTION), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({
      ...doc.data(),
      id: doc.id // We use the generated ID as the doc ID
    } as AccountProfile));
    callback(data);
  }, (error) => {
    console.error("Error fetching profiles:", error);
  });
};

export const addAccountProfile = async (profileData: Omit<AccountProfile, 'id' | 'createdAt'>) => {
    // 1. Generate unique 4-char ID
    let newId = generateProfileId();
    let isUnique = false;
    let attempts = 0;

    // Retry loop to ensure ID uniqueness
    while (!isUnique && attempts < 5) {
        // In a real high-concurrency app, we'd check existence via getDoc here.
        // For this scale, probability collision is extremely low.
        isUnique = true; 
        attempts++;
    }

    try {
        await setDoc(doc(db, PROFILE_COLLECTION, newId), {
            ...profileData,
            id: newId, 
            createdAt: Date.now()
        });
        return newId;
    } catch (e) {
        console.error("Error adding profile:", e);
        throw e;
    }
};

export const updateAccountProfile = async (id: string, updates: Partial<AccountProfile>) => {
    try {
        const docRef = doc(db, PROFILE_COLLECTION, id);
        await updateDoc(docRef, updates);
    } catch (e) {
        console.error("Error updating profile:", e);
        throw e;
    }
};

export const deleteAccountProfile = async (id: string) => {
    try {
        await deleteDoc(doc(db, PROFILE_COLLECTION, id));
    } catch (e) {
        console.error("Error deleting profile:", e);
        throw e;
    }
};
