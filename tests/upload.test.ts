import { beforeEach, describe, expect, it, vi } from 'vitest';

const { create, db } = vi.hoisted(() => ({
  create: vi.fn(),
  db: {
    flashcard: { findMany: vi.fn(), create: vi.fn(), findFirst: vi.fn(), update: vi.fn() },
    upload: { create: vi.fn(), update: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({ db }));
vi.mock('openai', () => ({
  default: class {
    chat = { completions: { create } };
  },
}));

import { POST as confirm } from '@/app/api/upload/confirm/route';
import { processVocabularyUpload } from '@/lib/ai';

const modelReturns = (vocabulary: unknown[]) =>
  create.mockResolvedValue({
    choices: [{ message: { content: JSON.stringify({ vocabulary }) } }],
  });

const postConfirm = async (vocabulary: unknown[]) => {
  const response = await confirm(
    new Request('http://localhost/api/upload/confirm', {
      method: 'POST',
      body: JSON.stringify({ vocabulary }),
    }) as never
  );
  return { status: response.status, body: await response.json() };
};

const term = (english: string, japaneseKanji: string, extra = {}) => ({
  english,
  japaneseKanji,
  hiragana: 'よみ',
  category: 'general',
  confidence: 0.9,
  needsClarification: false,
  ...extra,
});

beforeEach(() => {
  vi.clearAllMocks();
  process.env.OPENAI_API_KEY = 'test';
  db.flashcard.findMany.mockResolvedValue([]);
  db.upload.create.mockResolvedValue({ id: 'upload-1' });
});

describe('uploading vocabulary', () => {
  it('saves a translated term the model flagged as ambiguous without giving options', async () => {
    modelReturns([
      term('wealthy', '裕福'),
      term('to hang', '掛ける', { needsClarification: true }),
    ]);

    const result = await processVocabularyUpload('裕福\n掛ける', 'text');
    expect(result.clarificationsNeeded).toEqual([]);

    const { body } = await postConfirm(result.vocabulary);
    expect(body).toMatchObject({ total: 2, unsaved: [] });
    expect(db.flashcard.create.mock.calls.map(([c]) => c.data.front)).toEqual([
      'wealthy',
      'to hang',
    ]);
  });

  it('asks the user about an ambiguous term that has options but no translation yet', async () => {
    const options = [
      { japaneseKanji: '銀行', hiragana: 'ぎんこう', meaning: 'financial institution' },
      { japaneseKanji: '土手', hiragana: 'どて', meaning: 'riverbank' },
    ];
    modelReturns([
      term('bank', '', { needsClarification: true, clarificationOptions: options }),
    ]);

    const result = await processVocabularyUpload('bank', 'text');

    expect(result.status).toBe('needs_clarification');
    expect(result.clarificationsNeeded).toMatchObject([{ term: 'bank', options }]);
  });

  it('names every term it did not save', async () => {
    const { status, body } = await postConfirm([
      term('wealthy', '裕福'),
      term('bank', '銀行', { needsClarification: true }),
      term('untranslated', ''),
    ]);

    expect(status).toBe(200);
    expect(body).toMatchObject({ total: 1, unsaved: ['bank', 'untranslated'] });
  });
});
