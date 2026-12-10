import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  collection,
  doc,
  getFirestore,
  type CollectionReference,
  type DocumentReference,
  type DocumentData,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDO6Lxi4ULSAkbh7_UojIL4tcUTOf8uHBM',
  authDomain: 'pokerole---live.firebaseapp.com',
  projectId: 'pokerole---live',
  storageBucket: 'pokerole---live.firebasestorage.app',
  messagingSenderId: '832657544336',
  appId: '1:832657544336:web:4f517760827bb9effeb415',
};

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(firebaseApp);

export const ROOMS_COLLECTION = 'rooms';

export function getRoomsCollectionRef(): CollectionReference<DocumentData> {
  return collection(db, ROOMS_COLLECTION);
}

export function getRoomDocRef(roomCode: string): DocumentReference<DocumentData> {
  return doc(db, ROOMS_COLLECTION, roomCode);
}
