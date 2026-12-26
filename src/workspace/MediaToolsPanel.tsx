/** Interactive lab testing speech input, OCR/VIN review, autoValues, all 6 media fields, and image tool shells. */
import React, { useMemo, useRef, useState } from "react";
import { useGetIdentity } from "@refinedev/core";
import {
  SkAudioField,
  SkBarcodeField,
  SkFileField,
  SkImageAnnotator,
  SkImageCropper,
  SkImageField,
  SkLocationField,
  SkOcrReviewField,
  SkSignatureField,
  SkSpeechButton,
  SkVideoField,
  skDetectMediaCapabilities,
  skUseAutoValues,
  type SkMediaFieldValue,
} from "../sk";
import type { UserIdentity } from "../types";

export interface MediaToolsPanelProps {
  isAr: boolean;
}

const INLINE_STORAGE = { provider: "inline" as const, maxSizeMB: 10 };

export const MediaToolsPanel: React.FC<MediaToolsPanelProps> = ({ isAr }) => {
  const { data: identity } = useGetIdentity<UserIdentity>();
  const notesRef = useRef<HTMLTextAreaElement | null>(null);
  const [notes, setNotes] = useState("");
  const [vin, setVin] = useState("1M8GDM9AXKP042788");
  const [barcode, setBarcode] = useState("WO2026001");
  const [fileVal, setFileVal] = useState<SkMediaFieldValue>(null);
  const [imgVal, setImgVal] = useState<SkMediaFieldValue>(null);
  const [audioVal, setAudioVal] = useState<SkMediaFieldValue>(null);
  const [videoVal, setVideoVal] = useState<SkMediaFieldValue>(null);
  const [sigVal, setSigVal] = useState<SkMediaFieldValue>(null);
  const [locVal, setLocVal] = useState<SkMediaFieldValue>(null);

  const caps = useMemo(() => skDetectMediaCapabilities(), []);

  const autoSpecs = useMemo(
    () => ({
      createdAt: "now" as const,
      today: "today" as const,
      assignedTech: { kind: "currentUser" as const, userProperty: "name" as const },
    }),
    []
  );

  const autoVals = skUseAutoValues({
    specs: autoSpecs,
    access: identity
      ? { userId: String(identity.id), name: identity.name, email: identity.email, permissions: [] }
      : null,
    isAr,
  });

  return (
    <section className="space-y-4 min-w-0">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <h1 className="sk-text-lg font-bold text-slate-900 dark:text-slate-100">
          {isAr ? "مختبر العناصر الخاصة والوسائط" : "Special Inputs & Media Lab"}
        </h1>
        <p className="sk-text-xs text-slate-600 dark:text-slate-400">
          {isAr
            ? "اختبر الإملاء الصوتي، قراءة VIN/OCR مع المراجعة البشرية، القيم التلقائية، جميع حقول الوسائط الستة، وتحديد الموقع GPS، وهياكل أدوات الصور."
            : "Test speech dictation, VIN/OCR review, auto-values, all 6 media fields, GPS location, and image-tool shells."}
        </p>
        <div className="flex flex-wrap gap-2 sk-text-xs font-mono text-slate-600 dark:text-slate-300">
          <span>Clipboard: {caps.hasClipboard ? "✓" : "fallback"}</span>
          <span>Share: {caps.hasShare ? "✓" : "fallback"}</span>
          <span>Speech: {caps.hasSpeechRecognition ? "✓" : "✗"}</span>
          <span>Barcode: {caps.hasBarcodeDetector ? "native" : "JS"}</span>
          <span>GPS: {caps.hasGeolocation ? "✓" : "manual"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="lab-notes" className="sk-text-sm font-semibold">
              {isAr ? "ملاحظات (مع إملاء صوتي)" : "Notes (with dictation)"}
            </label>
            <SkSpeechButton
              targetRef={notesRef}
              mode="append"
              lang="ar-IQ"
              isAr={isAr}
              onTranscript={(text, isFinal) => {
                if (isFinal) setNotes((prev) => (prev ? `${prev} ${text}` : text));
              }}
            />
          </div>
          <textarea
            id="lab-notes"
            ref={notesRef}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isAr ? "اكتب الملاحظات أو استخدم زر الميكروفون..." : "Type notes or use the mic button..."}
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 sk-text-sm"
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <h2 className="sk-text-sm font-semibold">
            {isAr ? "فحص VIN / OCR مع مراجعة إلزامية" : "VIN / OCR (Mandatory Review)"}
          </h2>
          <SkOcrReviewField
            name="vin"
            value={vin}
            onChange={(v) => setVin(String(v ?? ""))}
            isAr={isAr}
            options={{ ocr: { isVin: true, taskId: "ocrPlateVin" } }}
            onAiAssistExtract={async () => [{ field: "vin", value: "1HGCM82633A004352" }]}
          />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="sk-text-sm font-semibold">{isAr ? "القيم التلقائية (autoValue)" : "Auto Values"}</h2>
            <button
              type="button"
              onClick={() => void autoVals.actions.resolveSync()}
              className="sk-touch-target sk-focus-ring min-h-[44px] px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-sky-800 sk-text-xs font-medium"
            >
              {isAr ? "تعبئة القيم الآن" : "Resolve now"}
            </button>
          </div>
          <pre dir="ltr" className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 sk-text-xs overflow-x-auto">
            {JSON.stringify(autoVals.state.values, null, 2)}
          </pre>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkBarcodeField name="barcode" label={isAr ? "باركود / QR" : "Barcode / QR"} value={barcode} onChange={(v) => setBarcode(String(v ?? ""))} isAr={isAr} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkImageField name="photo" label={isAr ? "صورة / كاميرا" : "Image / Camera"} value={imgVal} onChange={setImgVal} isAr={isAr} options={{ storage: INLINE_STORAGE }} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkFileField name="file" label={isAr ? "رفع ملف" : "File Upload"} value={fileVal} onChange={setFileVal} isAr={isAr} options={{ storage: INLINE_STORAGE }} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkAudioField name="audio" label={isAr ? "تسجيل صوت" : "Audio Recording"} value={audioVal} onChange={setAudioVal} isAr={isAr} options={{ storage: INLINE_STORAGE }} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkVideoField name="video" label={isAr ? "تسجيل فيديو" : "Video Recording"} value={videoVal} onChange={setVideoVal} isAr={isAr} options={{ storage: INLINE_STORAGE }} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkSignatureField name="signature" label={isAr ? "التوقيع" : "Signature"} value={sigVal} onChange={setSigVal} isAr={isAr} options={{ storage: INLINE_STORAGE }} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkLocationField name="location" label={isAr ? "الموقع الجغرافي (GPS)" : "Location (GPS)"} value={locVal} onChange={setLocVal} isAr={isAr} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkImageCropper name="crop" value={imgVal} onChange={setImgVal} isAr={isAr} aspect={16 / 9} />
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <SkImageAnnotator name="annotate" value={imgVal} onChange={setImgVal} isAr={isAr} preserveOriginal />
        </div>
      </div>
    </section>
  );
};
