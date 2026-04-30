export type BlockKind = "text" | "image" | "video" | "audio" | "wyr";

export type EditorBlock = {
  localId: string;
  type: BlockKind;
  payload: Record<string, any>;
  media_id: string | null;
};

export type WyrPayload = {
  option_a_text: string;
  option_b_text: string;
  option_a_media_id: string | null;
  option_b_media_id: string | null;
};
