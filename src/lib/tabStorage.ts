import { v4 as uuidv4 } from 'uuid';

/**
 * Public API for tab-specific storage
 * Used both by the concrete `TabStorage` implementation and the SSR mock.
 */
export interface TabStorageAPI {
  set(key: string, value: any): void;
  get<T>(key: string, defaultValue?: T): T | null;
  remove(key: string): void;
  clear(): void;
  getTabId(): string;
  getAllTabIds(): string[];
}

/**
 * Tab-specific storage manager
 * Each tab gets a unique ID stored in sessionStorage
 * Content is stored in localStorage with tab ID as prefix
 */
class TabStorage implements TabStorageAPI {
  private tabId: string;
  private readonly TAB_ID_KEY = '__tab_id__';
  private readonly STORAGE_PREFIX = 'tab_';

  constructor() {
    // Get or create tab ID from sessionStorage (tab-specific)
    const existingTabId = sessionStorage.getItem(this.TAB_ID_KEY);
    
    if (existingTabId) {
      this.tabId = existingTabId;
    } else {
      this.tabId = uuidv4();
      sessionStorage.setItem(this.TAB_ID_KEY, this.tabId);
    }

    // Clean up old tabs on initialization
    this.cleanupOldTabs();
  }

  private getKey(key: string): string {
    return `${this.STORAGE_PREFIX}${this.tabId}_${key}`;
  }

  /**
   * Save data for this specific tab
   */
  set(key: string, value: any): void {
    try {
      const storageKey = this.getKey(key);
      localStorage.setItem(storageKey, JSON.stringify(value));
      
      // Update last access time
      localStorage.setItem(`${storageKey}_lastAccess`, Date.now().toString());
    } catch (error) {
      console.error('Error saving to tab storage:', error);
    }
  }

  /**
   * Get data for this specific tab
   */
  get<T>(key: string, defaultValue?: T): T | null {
    try {
      const storageKey = this.getKey(key);
      const item = localStorage.getItem(storageKey);
      
      if (item === null) {
        return defaultValue ?? null;
      }
      
      // Update last access time
      localStorage.setItem(`${storageKey}_lastAccess`, Date.now().toString());
      
      return JSON.parse(item);
    } catch (error) {
      console.error('Error reading from tab storage:', error);
      return defaultValue ?? null;
    }
  }

  /**
   * Remove data for this specific tab
   */
  remove(key: string): void {
    const storageKey = this.getKey(key);
    localStorage.removeItem(storageKey);
    localStorage.removeItem(`${storageKey}_lastAccess`);
  }

  /**
   * Clear all data for this specific tab
   */
  clear(): void {
    const prefix = `${this.STORAGE_PREFIX}${this.tabId}_`;
    const keys = Object.keys(localStorage);
    
    keys.forEach(key => {
      if (key.startsWith(prefix)) {
        localStorage.removeItem(key);
      }
    });
  }

  /**
   * Clean up tabs that haven't been accessed in 24 hours
   */
  private cleanupOldTabs(): void {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    const keys = Object.keys(localStorage);
    
    keys.forEach(key => {
      if (key.endsWith('_lastAccess')) {
        const lastAccess = parseInt(localStorage.getItem(key) || '0');
        
        if (now - lastAccess > maxAge) {
          // Remove the lastAccess key and the associated data
          const dataKey = key.replace('_lastAccess', '');
          localStorage.removeItem(key);
          localStorage.removeItem(dataKey);
        }
      }
    });
  }

  /**
   * Get current tab ID
   */
  getTabId(): string {
    return this.tabId;
  }

  /**
   * List all active tabs (for debugging)
   */
  getAllTabIds(): string[] {
    const keys = Object.keys(localStorage);
    const tabIds = new Set<string>();
    
    keys.forEach(key => {
      if (key.startsWith(this.STORAGE_PREFIX)) {
        const match = key.match(/tab_([^_]+)_/);
        if (match) {
          tabIds.add(match[1]);
        }
      }
    });
    
    return Array.from(tabIds);
  }
}

// Export singleton instance
let tabStorage: TabStorageAPI | null = null;

export const getTabStorage = (): TabStorageAPI => {
  if (typeof window === 'undefined') {
    // Return mock for SSR
    const ssrMock: TabStorageAPI = {
      set: () => {},
      get: () => null,
      remove: () => {},
      clear: () => {},
      getTabId: () => 'ssr',
      getAllTabIds: () => [],
    };

    return ssrMock;
  }

  if (!tabStorage) {
    tabStorage = new TabStorage();
  }

  return tabStorage;
};

export default TabStorage;
