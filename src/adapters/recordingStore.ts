/** Recordings live in this browser only (IndexedDB). Swap this file to sync them elsewhere. */
import type { Recording } from '../exercises/recordings';

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('carnatic-ear', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('recordings', { keyPath: 'id' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('recordings', mode);
      const request = action(tx.objectStore('recordings'));
      tx.oncomplete = () => { open.result.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}

export const loadRecordings = () => run<Recording[]>('readonly', (s) => s.getAll());
export const saveRecording = (r: Recording) => run('readwrite', (s) => s.put(r));
export const deleteRecording = (id: string) => run('readwrite', (s) => s.delete(id));
