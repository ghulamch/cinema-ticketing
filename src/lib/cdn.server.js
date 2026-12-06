const DEFAULT_CDN_BASE = "https://cdn.webly.my.id/api/v1";

export function getCdnConfig() {
  const baseUrl = String(process.env.CDN_BASE_URL || DEFAULT_CDN_BASE)
    .trim()
    .replace(/\/+$/, "");
  const token = String(process.env.CDN_API_TOKEN || process.env.CDN_API_KEY || "").trim();
  const projectCode = String(process.env.CDN_PROJECT_CODE || "").trim();

  let origin = "https://cdn.webly.my.id";
  try {
    origin = new URL(baseUrl).origin;
  } catch {
    // Keep default origin
  }

  return { baseUrl, origin, token, projectCode };
}

export function isCdnConfigured() {
  return Boolean(getCdnConfig().token);
}

function resolveMediaUrl(payload, origin) {
  const candidates = [
    payload?.data?.url,
    payload?.data?.public_url,
    payload?.data?.file_url,
    payload?.data?.webp_url,
    payload?.data?.media?.url,
    payload?.data?.media?.public_url,
    payload?.url,
    payload?.public_url,
    payload?.file_url,
  ];
  for (const raw of candidates) {
    if (typeof raw === "string" && raw.trim()) {
      const val = raw.trim();
      if (/^https?:\/\//i.test(val)) return val;
      if (val.startsWith("/")) return `${origin}${val}`;
      return `${origin}/${val}`;
    }
  }
  return null;
}

export async function uploadBufferToCdn(
  buffer,
  { filename = "upload.webp", mimeType = "image/webp", originalName = "", projectCode = "", alias = "" } = {}
) {
  const { baseUrl, origin, token, projectCode: defaultProjectCode } = getCdnConfig();
  if (!token) {
    throw new Error("CDN_API_TOKEN belum dikonfigurasi.");
  }

  const formData = new FormData();
  const blob = new Blob([buffer], { type: mimeType });
  formData.append("image", blob, filename);

  const effectiveProject = (projectCode || defaultProjectCode).trim();
  if (effectiveProject) {
    formData.append("project_code", effectiveProject);
  }
  if (originalName && String(originalName).trim()) {
    formData.append("original_name", String(originalName).trim().slice(0, 120));
  }
  if (alias && String(alias).trim()) {
    formData.append("alias", String(alias).trim().slice(0, 80));
  }

  const res = await fetch(`${baseUrl}/media`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: formData,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = payload?.message || payload?.error || `HTTP ${res.status}`;
    throw new Error(`Upload ke CDN gagal: ${errMsg}`);
  }

  const url = resolveMediaUrl(payload, origin);
  if (!url) {
    throw new Error("CDN tidak mengembalikan URL gambar yang valid.");
  }

  return {
    url,
    id: payload?.data?.id || payload?.id || null,
    raw: payload,
  };
}

export async function deleteCdnMediaByUrl(mediaUrl) {
  const { baseUrl, origin, token } = getCdnConfig();
  if (!token || !mediaUrl || typeof mediaUrl !== "string") return false;

  try {
    const parsed = new URL(mediaUrl);
    if (parsed.origin !== origin) return false;
    const segments = parsed.pathname.split("/").filter(Boolean);
    const identifier = segments[segments.length - 1];
    if (!identifier) return false;

    const res = await fetch(`${baseUrl}/media/${encodeURIComponent(identifier)}?force=true`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
    });
    return res.ok;
  } catch {
    return false;
  }
}
