import { api } from "./api";

export type UploadInit = {
  media_id: string;
  upload_url: string;
  r2_key: string;
  headers: Record<string, string>;
};

export type Media = {
  id: string;
  r2_key: string;
  mime: string;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  duration_ms: number | null;
  status: "pending" | "ready" | "failed";
  created_at: string;
};

export type UploadProgress = (loaded: number, total: number) => void;

export async function uploadBlob(
  blob: Blob,
  filename: string,
  onProgress?: UploadProgress,
): Promise<Media> {
  const init = await api<UploadInit>("/admin/media/init", {
    method: "POST",
    body: { filename, mime: blob.type || "application/octet-stream", size: blob.size },
  });

  await putWithProgress(init.upload_url, blob, init.headers, onProgress);

  return api<Media>(`/admin/media/${init.media_id}/complete`, {
    method: "POST",
  });
}

export async function getMediaUrl(id: string): Promise<{ media: Media; url: string }> {
  return api(`/admin/media/${id}`);
}

function putWithProgress(
  url: string,
  blob: Blob,
  headers: Record<string, string>,
  onProgress?: UploadProgress,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`upload failed: ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("upload failed (network)"));
    xhr.send(blob);
  });
}
