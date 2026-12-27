'use client';
import { Affix, Anchor, Button, FileButton, Radio, SegmentedControl, Stack, Text, Textarea } from '@mantine/core';
import { Camera, FileText, Image as ImageIcon, MessageSquare, Square, Upload, Video } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { confirmFeedbackAttachments, createFeedback, requestFeedbackUpload } from '@/app/actions/feedback';
import { useI18n } from '@/lib/i18n/client';
import { fileSize, FileRow } from '@/components/FileRow';
import { Sheet, SheetActions } from '@/components/Sheet';
import { toast } from '@/components/toast';
import classes from './feedback.module.css';

const MAX_BYTES = 50 * 1024 * 1024;

type Attachment = { file: File; kind: 'file' | 'screenshot' | 'recording'; at: Date };

const KIND_ICON = { file: FileText, screenshot: ImageIcon, recording: Video };

const Ctx = createContext<() => void>(() => undefined);
/** Opens the Send feedback panel from anywhere in the app shell. */
export const useOpenFeedback = () => useContext(Ctx);

export function FeedbackModalProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  return (
    <Ctx.Provider value={() => setOpened(true)}>
      {children}
      <FeedbackModal opened={opened} onClose={() => setOpened(false)} />
    </Ctx.Provider>
  );
}

export function SendFeedbackButton({ label }: { label: string }) {
  const open = useOpenFeedback();
  return (
    <Button variant="light" leftSection={<MessageSquare size={16} strokeWidth={1.5} />} onClick={open}>
      {label}
    </Button>
  );
}

const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function FeedbackModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [type, setType] = useState<'bug' | 'feature'>('bug');
  const [v, setV] = useState({ did: '', expected: '', happened: '', description: '', rating: '' });
  const [files, setFiles] = useState<Attachment[]>([]);
  const [hidden, setHidden] = useState(false);
  const [recording, setRecording] = useState<{ recorder: MediaRecorder; started: number } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [canCapture, setCanCapture] = useState(true);
  const [pending, start] = useTransition();
  const chunks = useRef<Blob[]>([]);

  useEffect(() => setCanCapture(typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia), []);
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - recording.started) / 1000)), 500);
    return () => clearInterval(id);
  }, [recording]);

  const addFile = (file: File, kind: Attachment['kind']) => {
    if (file.size > MAX_BYTES) {
      toast(t('feedback.tooBig', { name: file.name }));
      return;
    }
    setFiles((fs) => [...fs, { file, kind, at: new Date() }]);
  };

  /** Hides the panel, asks the browser for a screen, grabs one frame. */
  const screenshot = async () => {
    setHidden(true);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      await sleep(400);
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')!.drawImage(video, 0, 0);
      stream.getTracks().forEach((tr) => tr.stop());
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
      if (blob) addFile(new File([blob], `screenshot-${Date.now()}.png`, { type: 'image/png' }), 'screenshot');
    } catch {
      // The person cancelled the browser's prompt.
    } finally {
      setHidden(false);
    }
  };

  const record = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    } catch {
      return;
    }
    const mimeType = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    chunks.current = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      const type = recorder.mimeType || 'video/webm';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      addFile(new File(chunks.current, `recording-${Date.now()}.${ext}`, { type }), 'recording');
      setRecording(null);
      setHidden(false);
    };
    // Stopping from the browser's own "Stop sharing" bar ends the recording too.
    stream.getVideoTracks()[0]?.addEventListener('ended', () => recorder.state !== 'inactive' && recorder.stop());
    recorder.start(1000);
    setElapsed(0);
    setRecording({ recorder, started: Date.now() });
    setHidden(true);
  };

  const reset = () => {
    setV({ did: '', expected: '', happened: '', description: '', rating: '' });
    setFiles([]);
    setType('bug');
  };

  const valid = type === 'bug' ? !!(v.did.trim() && v.expected.trim() && v.happened.trim()) : !!(v.description.trim() && v.rating);

  const submit = () =>
    start(async () => {
      try {
        const id = await createFeedback(
          type === 'bug'
            ? { type, did: v.did, expected: v.expected, happened: v.happened, page: pathname }
            : { type, description: v.description, rating: Number(v.rating), page: pathname },
        );
        const uploaded = files.length ? await upload(id, files).catch(() => 0) : 0;
        toast(t(uploaded < files.length ? 'feedback.filesFailed' : 'feedback.sent'));
        reset();
        onClose();
        router.refresh();
      } catch {
        toast(t('common.somethingWrong'), { label: t('common.tryAgain'), onClick: submit });
      }
    });

  const time = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const field = (key: 'did' | 'expected' | 'happened' | 'description', label: string) => (
    <Textarea label={label} autosize minRows={2} maxRows={10} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.currentTarget.value })} />
  );

  return (
    <>
      {recording && (
        <Affix position={{ bottom: 24, left: 0, right: 0 }} className={classes.recorderDock}>
          <div className={classes.recorder}>
            <span className={classes.recDot} aria-hidden />
            <span className="tabular" role="timer" aria-label={t('feedback.recordingNow')}>
              {time}
            </span>
            <Button leftSection={<Square size={14} strokeWidth={1.5} fill="currentColor" />} onClick={() => recording.recorder.stop()}>
              {t('feedback.stopRecording')}
            </Button>
          </div>
        </Affix>
      )}
      <Sheet opened={opened && !hidden} onClose={onClose} title={t('feedback.send')} description={t('feedback.modalDesc')}>
        <SegmentedControl
          fullWidth
          value={type}
          aria-label={t('feedback.type')}
          onChange={(x) => setType(x as 'bug' | 'feature')}
          data={(['bug', 'feature'] as const).map((k) => ({ value: k, label: t(`feedback.types.${k}`) }))}
        />
        {type === 'bug' ? (
          <>
            {field('did', t('feedback.did'))}
            {field('expected', t('feedback.expected'))}
            {field('happened', t('feedback.happened'))}
          </>
        ) : (
          <>
            {field('description', t('feedback.help'))}
            <Radio.Group label={t('feedback.importance')} value={v.rating} onChange={(rating) => setV({ ...v, rating })}>
              <Stack gap={12} mt={12}>
                {([5, 4, 3, 2, 1] as const).map((n) => (
                  <Radio key={n} value={String(n)} color="bemki" label={t(`feedback.ratings.r${n}`)} />
                ))}
              </Stack>
            </Radio.Group>
          </>
        )}
        <div className={classes.attach}>
          {type === 'bug' && (
            <Text fz="sm" lh="20px" fw={600}>
              {t('feedback.attach')}
            </Text>
          )}
          {files.map((a, i) => {
            const name = a.kind === 'file' ? a.file.name : t(`feedback.${a.kind}`);
            return (
              <FileRow
                key={i}
                icon={KIND_ICON[a.kind]}
                name={name}
                info={a.kind === 'file' ? fileSize(a.file.size) : t('feedback.fileMeta', { time: clock(a.at), size: fileSize(a.file.size) })}
                action={
                  <Anchor component="button" type="button" aria-label={`${t('common.remove')}: ${name}`} onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>
                    {t('common.remove')}
                  </Anchor>
                }
              />
            );
          })}
          <div className={classes.attachButtons}>
            <FileButton onChange={(fs) => fs.forEach((f) => addFile(f, 'file'))} multiple>
              {(props) => (
                <Button {...props} variant="light" leftSection={<Upload size={16} strokeWidth={1.5} />}>
                  {t('feedback.uploadFile')}
                </Button>
              )}
            </FileButton>
            {canCapture && type === 'bug' && (
              <>
                <Button variant="light" leftSection={<Camera size={16} strokeWidth={1.5} />} onClick={screenshot}>
                  {t('feedback.takeScreenshot')}
                </Button>
                <Button variant="light" leftSection={<Video size={16} strokeWidth={1.5} />} onClick={record}>
                  {t('feedback.recordScreen')}
                </Button>
              </>
            )}
          </div>
          {!canCapture && type === 'bug' && (
            <Text fz="sm" lh="20px" c="dimmed">
              {t('feedback.noCapture')}
            </Text>
          )}
        </div>
        <SheetActions>
          <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button disabled={!valid} loading={pending} onClick={submit}>
            {t(type === 'bug' ? 'feedback.sendReport' : 'feedback.sendRequest')}
          </Button>
        </SheetActions>
      </Sheet>
    </>
  );
}

/** Uploads straight to storage by presigned URL, then records the files on the report. */
async function upload(id: string, files: Attachment[]) {
  const done: { key: string; filename: string; contentType: string; kind: string }[] = [];
  for (const a of files) {
    const { key, url } = await requestFeedbackUpload(id, { filename: a.file.name, contentType: a.file.type, size: a.file.size });
    const r = await fetch(url, { method: 'PUT', body: a.file, headers: { 'content-type': a.file.type || 'application/octet-stream' } });
    if (r.ok) done.push({ key, filename: a.file.name, contentType: a.file.type, kind: a.kind });
  }
  if (done.length) await confirmFeedbackAttachments(id, done);
  return done.length;
}
