// Cai dat lien he doc tu API (admin quan tri), fallback gia tri MER that.
// Kenh nao trong thi nut tu an; dien trong admin la hien, khong sua code.
export interface MerSettings {
  storeName: string;
  hotline: string;
  zalo: string;
  facebook: string;
  messenger: string;
  telegram: string;
  tiktok: string;
  youtube: string;
  address: string;
  openHours: string;
  announcement: string;
}

const FALLBACK: MerSettings = {
  storeName: "MER Team",
  hotline: "093.878.8091",
  zalo: "https://zalo.me/0938788091",
  facebook: "https://www.facebook.com/subin.subin.90",
  messenger: "https://m.me/subin.subin.90",
  telegram: "",
  tiktok: "",
  youtube: "",
  address: "Sài Gòn",
  openHours: "8:00–21:00 hằng ngày",
  announcement: "",
};

export function useSettings() {
  const config = useRuntimeConfig();
  const settings = useState<MerSettings>("mer-settings", () => ({ ...FALLBACK }));
  const loaded = useState<boolean>("mer-settings-loaded", () => false);
  async function load() {
    if (loaded.value) return settings.value;
    try {
      const data = await $fetch<Partial<MerSettings>>(
        `${config.public.apiBase}/public/settings`,
        { timeout: 4000 },
      );
      settings.value = { ...FALLBACK, ...data };
    } catch {
      // API chua co endpoint/chua chay: dung fallback that, khong bia du lieu.
    }
    loaded.value = true;
    return settings.value;
  }
  return { settings, load };
}
