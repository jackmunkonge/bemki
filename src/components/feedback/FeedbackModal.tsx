'use client';
import { ActionIcon, Affix, Box, Button, FileButton, Group, Modal, Radio, SegmentedControl, SimpleGrid, Stack, Text, Textarea, ThemeIcon, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { Bug, Camera, FileText, Image as ImageIcon, Lightbulb, Paperclip, Square, Video, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { confirmFeedbackAttachments, createFeedback, requestFeedbackUpload } from '@/app/actions/feedback';
import { useI18n } from '@/lib/i18n/client';

const MAX_BYTES = 50 * 1024 * 1024;

type Attachment = { file: File; kind: 'file' | 'screenshot' | 'recording'; at: Date };

const Ctx = createContext<() => void>(() => undefined);
/** Opens the Send feedback modal from anywhere in the app shell. */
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
    <Button variant="default" leftSection={<FileText size={16} strokeWidth={1.5} />} onClick={open}>
      {label}
    </Button>
  );
}

function size(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function FeedbackModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const phone = useMediaQuery('(max-width: 36em)');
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
      notifications.show({ message: t('feedback.tooBig', { name: file.name }) });
      return;
    }
    setFiles((fs) => [...fs, { file, kind, at: new Date() }]);
  };

  /** Hides the modal, asks the browser for a screen, grabs one frame. */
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
      const id = await createFeedback(
        type === 'bug'
          ? { type, did: v.did, expected: v.expected, happened: v.happened, page: pathname }
          : { type, description: v.description, rating: Number(v.rating), page: pathname },
      );
      if (type === 'bug' && files.length) {
        const done: { key: string; filename: string; contentType: string; kind: string }[] = [];
        for (const a of files) {
          const { key, url } = await requestFeedbackUpload(id, { filename: a.file.name, contentType: a.file.type, size: a.file.size });
          const r = await fetch(url, { method: 'PUT', body: a.file, headers: { 'content-type': a.file.type || 'application/octet-stream' } });
          if (r.ok) done.push({ key, filename: a.file.name, contentType: a.file.type, kind: a.kind });
        }
        if (done.length) await confirmFeedbackAttachments(id, done);
      }
      notifications.show({ message: t('feedback.sent') });
      reset();
      onClose();
      router.refresh();
    });

  const mm = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
  const ratingRows = [5, 4, 3, 2, 1] as const;

  return (
    <>
      {recording && (
        <Affix position={{ bottom: 24, left: '50%' }} style={{ transform: 'translateX(-50%)' }}>
          <Button leftSection={<Square size={14} strokeWidth={1.5} fill="currentColor" />} onClick={() => recording.recorder.stop()} style={{ boxShadow: 'var(--bemki-float)' }}>
            {t('feedback.stopRecording', { time: mm })}
          </Button>
        </Affix>
      )}
      <Modal
        opened={opened && !hidden}
        onClose={onClose}
        size={560}
        fullScreen={phone}
        title={
          <Box>
            <Text fz={17} lh="24px" fw={600}>
              {t('feedback.send')}
            </Text>
            <Text fz="sm" c="dimmed">
              {t('feedback.modalDesc')}
            </Text>
          </Box>
        }
      >
        <Stack gap={20}>
          <SegmentedControl
            fullWidth
            value={type}
            onChange={(x) => setType(x as 'bug' | 'feature')}
            styles={{ root: { background: 'var(--bemki-sunken)' } }}
            data={[
              { value: 'bug', label: <Group gap={8} justify="center" wrap="nowrap"><Bug size={16} strokeWidth={1.5} />{t('feedback.types.bug')}</Group> },
              { value: 'feature', label: <Group gap={8} justify="center" wrap="nowrap"><Lightbulb size={16} strokeWidth={1.5} />{t('feedback.types.feature')}</Group> },
            ]}
          />
          {type === 'bug' ? (
            <>
              <Textarea label={t('feedback.did')} withAsterisk autosize minRows={2} value={v.did} onChange={(e) => setV({ ...v, did: e.currentTarget.value })} />
              <Textarea label={t('feedback.expected')} withAsterisk autosize minRows={1} value={v.expected} onChange={(e) => setV({ ...v, expected: e.currentTarget.value })} />
              <Textarea label={t('feedback.happened')} withAsterisk autosize minRows={2} value={v.happened} onChange={(e) => setV({ ...v, happened: e.currentTarget.value })} />
              <Stack gap={8}>
                <Text fz="sm" fw={600}>
                  {t('feedback.attach')}{' '}
                  <Text span fz="sm" fw={400} c="dimmed">
                    {t('common.optional').toLowerCase()}
                  </Text>
                </Text>
                <SimpleGrid cols={{ base: 1, xs: canCapture ? 3 : 1 }} spacing={8}>
                  <FileButton onChange={(fs) => fs.forEach((f) => addFile(f, 'file'))} multiple>
                    {(props) => (
                      <Button {...props} variant="default" leftSection={<Paperclip size={16} strokeWidth={1.5} />}>
                        {t('feedback.uploadFile')}
                      </Button>
                    )}
                  </FileButton>
                  {canCapture && (
                    <>
                      <Button variant="default" leftSection={<Camera size={16} strokeWidth={1.5} />} onClick={screenshot}>
                        {t('feedback.takeScreenshot')}
                      </Button>
                      <Button variant="default" leftSection={<Video size={16} strokeWidth={1.5} />} onClick={record}>
                        {t('feedback.recordScreen')}
                      </Button>
                    </>
                  )}
                </SimpleGrid>
                {!canCapture && (
                  <Text fz="xs" c="dimmed">
                    {t('feedback.noCapture')}
                  </Text>
                )}
                {files.map((a, i) => (
                  <Group key={i} gap={12} p={8} wrap="nowrap" style={{ border: '1px solid var(--bemki-line)', borderRadius: 8 }}>
                    <ThemeIcon c="var(--bemki-ink-muted)" bg="var(--bemki-sunken)">
                      {a.kind === 'recording' ? <Video size={18} strokeWidth={1.5} /> : <ImageIcon size={18} strokeWidth={1.5} />}
                    </ThemeIcon>
                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Text fz="sm" truncate>
                        {a.kind === 'file' ? a.file.name : t(`feedback.${a.kind}`)}
                      </Text>
                      <Text fz="xs" c="dimmed">
                        {t('feedback.fileMeta', { time: clock(a.at), size: size(a.file.size) })}
                      </Text>
                    </Box>
                    <ActionIcon variant="subtle" color="gray" aria-label={t('common.delete')} onClick={() => setFiles((fs) => fs.filter((_, j) => j !== i))}>
                      <X size={16} strokeWidth={1.5} />
                    </ActionIcon>
                  </Group>
                ))}
              </Stack>
            </>
          ) : (
            <>
              <Textarea label={t('feedback.help')} withAsterisk autosize minRows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.currentTarget.value })} />
              <Radio.Group label={t('feedback.importance')} withAsterisk value={v.rating} onChange={(x) => setV({ ...v, rating: x })}>
                <Stack gap={8} mt={8}>
                  {ratingRows.map((n) => {
                    const on = v.rating === String(n);
                    return (
                      <UnstyledButton
                        key={n}
                        onClick={() => setV({ ...v, rating: String(n) })}
                        px={12}
                        py={8}
                        style={{ borderRadius: 8, border: `1px solid ${on ? 'var(--bemki-accent)' : 'var(--bemki-line)'}`, background: on ? 'var(--bemki-accent-soft)' : undefined }}
                      >
                        <Group gap={12} wrap="nowrap">
                          <Radio value={String(n)} color="bemki" aria-label={t(`feedback.ratings.r${n}`)} />
                          <Text fz="sm" c="dimmed" className="tabular">
                            {n}
                          </Text>
                          <Text fz="sm" fw={600}>
                            {t(`feedback.ratings.r${n}`)}
                          </Text>
                          <Text fz="sm" c="dimmed">
                            {t(`feedback.ratings.r${n}hint`)}
                          </Text>
                        </Group>
                      </UnstyledButton>
                    );
                  })}
                </Stack>
              </Radio.Group>
            </>
          )}
          <Group justify="flex-end" gap={8} className="feedback-actions">
            <Button variant="subtle" color="gray" c="var(--bemki-ink)" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button disabled={!valid} loading={pending} onClick={submit}>
              {type === 'bug' ? t('feedback.sendReport') : t('feedback.sendRequest')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
