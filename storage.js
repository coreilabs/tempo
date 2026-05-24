(function () {
  const DB_NAME = "amor-fraterno-tempo";
  const DB_VERSION = 1;
  const STORE = "dados";
  const KEY = "estado";
  const FALLBACK_KEY = "amorFraternoTempoEstado";

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB indisponível"));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function readIndexedDb() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  }

  async function writeIndexedDb(value) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clearIndexedDb() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  window.TempoStorage = {
    async load() {
      try {
        const value = await readIndexedDb();
        if (value) return value;
      } catch (error) {
        console.warn("IndexedDB indisponível, usando localStorage.", error);
      }

      const raw = localStorage.getItem(FALLBACK_KEY);
      return raw ? JSON.parse(raw) : null;
    },

    async save(value) {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(value));
      try {
        await writeIndexedDb(value);
      } catch (error) {
        console.warn("Falha ao salvar no IndexedDB. Dados preservados no localStorage.", error);
      }
    },

    async clear() {
      localStorage.removeItem(FALLBACK_KEY);
      try {
        await clearIndexedDb();
      } catch (error) {
        console.warn("Falha ao limpar IndexedDB.", error);
      }
    }
  };
})();
