import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from './prisma/db.js';

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env['JWT_SECRET'] || 'klucz_jwt_platforma_edukacyjna_2026';

const auth = (req: any, res: any, next: any) => {
  const header = req.headers.authorization;
  if (!header) {
    return res.status(401).json({ error: 'Brak tokenu autoryzacji' });
  }

  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET) as {
      userId: number;
      login: string;
      username: string;
    };
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Nieprawidłowy lub wygasły token' });
  }
};

function calculateStreak(sessions: any[]): number {
  if (sessions.length === 0) return 0;

  const uniqueDays = new Set(
    sessions.map((s) => new Date(s.createdAt).toISOString().slice(0, 10))
  );

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (!uniqueDays.has(todayStr) && !uniqueDays.has(yesterdayStr)) {
    return 0;
  }

  let streak = 0;
  const cursor = new Date(uniqueDays.has(todayStr) ? todayStr : yesterdayStr);

  while (uniqueDays.has(cursor.toISOString().slice(0, 10))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function summarizeUserStats(userId: number, decks: any[], sessions: any[]) {
  const userDecks = decks.filter((d) => d.authorId === userId);
  const userSessions = sessions.filter((s) => s.userId === userId);
  const quizSessions = userSessions.filter((s) => s.type === 'quiz');

  const avgQuizScore =
    quizSessions.length > 0
      ? Math.round(quizSessions.reduce((acc, s) => acc + s.scorePercent, 0) / quizSessions.length)
      : 0;

  const totalItemsStudied = userSessions.reduce((acc, s) => acc + s.itemsCount, 0);
  const publicDecks = userDecks.filter((d) => d.isPublic && !d.isCloned);
  const publicDeckIds = new Set(publicDecks.map((d) => d.id));
  const totalDownloads = decks.filter(
    (d) => d.sourceDeckId !== null && publicDeckIds.has(d.sourceDeckId)
  ).length;

  return {
    decksCount: userDecks.length,
    publicDecksCount: publicDecks.length,
    totalDownloads,
    sessionsCount: userSessions.length,
    quizSessionsCount: quizSessions.length,
    avgQuizScore,
    totalItemsStudied,
    streakDays: calculateStreak(userSessions),
  };
}

app.get('/', (req, res) => {
  res.json({ status: 'OK', message: 'Backend platformy działa!' });
});

app.post('/api/auth/register', async (req, res) => {
  const { login, username, password } = req.body;
  if (!login || !username || !password) {
    return res.status(400).json({ error: 'Wypełnij login, nazwę użytkownika oraz hasło.' });
  }

  const existing = await db.orm.public.User.where({ login: login.trim() }).first();
  if (existing) {
    return res.status(409).json({ error: 'Ten login jest już zajęty.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.orm.public.User.create({
    login: login.trim(),
    username: username.trim(),
    bio: '',
    passwordHash,
  });

  const token = jwt.sign(
    { userId: user.id, login: user.login, username: user.username },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { id: user.id, login: user.login, username: user.username, bio: user.bio || '' },
  });
});

app.post('/api/auth/login', async (req, res) => {
  const { login, password } = req.body;
  if (!login || !password) {
    return res.status(400).json({ error: 'Podaj login i hasło.' });
  }

  const user = await db.orm.public.User.where({ login: login.trim() }).first();
  if (!user) {
    return res.status(401).json({ error: 'Nieprawidłowy login lub hasło.' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ error: 'Nieprawidłowy login lub hasło.' });
  }

  const token = jwt.sign(
    { userId: user.id, login: user.login, username: user.username },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { id: user.id, login: user.login, username: user.username, bio: user.bio || '' },
  });
});

app.patch('/api/profile', auth, async (req: any, res) => {
  const { username, bio } = req.body;
  if (!username || !username.trim()) {
    return res.status(400).json({ error: 'Nazwa użytkownika nie może być pusta.' });
  }

  const updated = await db.orm.public.User.where({ id: req.user.userId }).update({
    username: username.trim(),
    bio: (bio || '').trim(),
  });

  const token = jwt.sign(
    { userId: req.user.userId, login: req.user.login, username: username.trim() },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: {
      id: req.user.userId,
      login: req.user.login,
      username: username.trim(),
      bio: (bio || '').trim(),
    },
    updated,
  });
});

app.get('/api/users/:id/profile', auth, async (req: any, res) => {
  const targetUserId = Number(req.params.id);
  const targetUser = await db.orm.public.User.where({ id: targetUserId }).first();

  if (!targetUser) {
    return res.status(404).json({ error: 'Nie znaleziono użytkownika.' });
  }

  const allDecks = await db.orm.public.Deck.all();
  const myDecks = allDecks.filter((d) => d.authorId === req.user.userId);
  const flashcards = await db.orm.public.Flashcard.all();
  const questions = await db.orm.public.QuizQuestion.all();
  const sessions = await db.orm.public.StudySession.all();

  const publicDecks = allDecks
    .filter((d) => d.authorId === targetUserId && d.isPublic && !d.isCloned)
    .map((deck) => ({
      ...deck,
      flashcardsCount: flashcards.filter((f) => f.deckId === deck.id).length,
      questionsCount: questions.filter((q) => q.deckId === deck.id).length,
      downloadsCount: allDecks.filter((d) => d.sourceDeckId === deck.id).length,
      isOwn: deck.authorId === req.user.userId,
      alreadyDownloaded: myDecks.some((d) => d.sourceDeckId === deck.id),
    }));

  res.json({
    user: {
      id: targetUser.id,
      username: targetUser.username,
      bio: targetUser.bio || '',
      createdAt: targetUser.createdAt,
      isMe: targetUser.id === req.user.userId,
    },
    stats: summarizeUserStats(targetUserId, allDecks, sessions),
    myStats: summarizeUserStats(req.user.userId, allDecks, sessions),
    publicDecks,
  });
});

app.post('/api/sessions', auth, async (req: any, res) => {
  const deckId = Number(req.body.deckId);
  const type = req.body.type === 'flashcards' ? 'flashcards' : 'quiz';
  const scorePercent = Math.max(0, Math.min(100, Number(req.body.scorePercent) || 0));
  const itemsCount = Math.max(0, Number(req.body.itemsCount) || 0);
  const durationSeconds = Math.max(0, Number(req.body.durationSeconds) || 0);

  const deck = await db.orm.public.Deck.where({ id: deckId }).first();
  if (!deck) {
    return res.status(404).json({ error: 'Nie znaleziono zestawu.' });
  }

  const created = await db.orm.public.StudySession.create({
    type,
    scorePercent,
    itemsCount,
    durationSeconds,
    userId: req.user.userId,
    deckId,
  });

  const allDecks = await db.orm.public.Deck.all();
  const allSessions = await db.orm.public.StudySession.all();

  const rootDeckId = deck.sourceDeckId ?? deck.id;
  const familyDeckIds = new Set(
    allDecks
      .filter((d) => d.id === rootDeckId || d.sourceDeckId === rootDeckId)
      .map((d) => d.id)
  );

  const familySessions = allSessions.filter(
    (s) => familyDeckIds.has(s.deckId) && s.type === type
  );

  const avgScorePercent =
    familySessions.length > 0
      ? Math.round(
          familySessions.reduce((acc, s) => acc + s.scorePercent, 0) / familySessions.length
        )
      : scorePercent;

  const totalItems = familySessions.reduce((acc, s) => acc + s.itemsCount, 0);
  const totalSeconds = familySessions.reduce((acc, s) => acc + s.durationSeconds, 0);
  const avgSecondsPerItem = totalItems > 0 ? Math.round(totalSeconds / totalItems) : 0;

  res.json({
    session: created,
    benchmark: {
      attemptsCount: familySessions.length,
      avgScorePercent,
      avgSecondsPerItem,
    },
  });
});

app.get('/api/stats/overview', auth, async (req: any, res) => {
  const userId = req.user.userId;
  const allUsers = await db.orm.public.User.all();
  const allDecks = await db.orm.public.Deck.all();
  const flashcards = await db.orm.public.Flashcard.all();
  const questions = await db.orm.public.QuizQuestion.all();
  const allSessions = await db.orm.public.StudySession.all();

  const myDecks = allDecks.filter((d) => d.authorId === userId);
  const mySessions = allSessions.filter((s) => s.userId === userId);
  const myStats = summarizeUserStats(userId, allDecks, allSessions);

  const totalFlashcards = myDecks.reduce(
    (acc, d) => acc + flashcards.filter((f) => f.deckId === d.id).length,
    0
  );
  const totalQuestions = myDecks.reduce(
    (acc, d) => acc + questions.filter((q) => q.deckId === d.id).length,
    0
  );

  const dailyActivity = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const isoDay = date.toISOString().slice(0, 10);
    const label = `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}`;
    const daySessions = mySessions.filter(
      (s) => new Date(s.createdAt).toISOString().slice(0, 10) === isoDay
    );
    dailyActivity.push({
      date: isoDay,
      label,
      itemsCount: daySessions.reduce((acc, s) => acc + s.itemsCount, 0),
      sessionsCount: daySessions.length,
    });
  }

  const deckBreakdown = myDecks.map((d) => {
    const deckQuizSessions = mySessions.filter((s) => s.deckId === d.id && s.type === 'quiz');
    const avgScore =
      deckQuizSessions.length > 0
        ? Math.round(
            deckQuizSessions.reduce((acc, s) => acc + s.scorePercent, 0) / deckQuizSessions.length
          )
        : null;

    return {
      id: d.id,
      name: d.name,
      flashcardsCount: flashcards.filter((f) => f.deckId === d.id).length,
      questionsCount: questions.filter((q) => q.deckId === d.id).length,
      avgQuizScore: avgScore,
      attemptsCount: deckQuizSessions.length,
    };
  });

  const attemptedDecks = deckBreakdown.filter((d) => d.avgQuizScore !== null);
  const hardestDeck =
    attemptedDecks.length > 0
      ? [...attemptedDecks].sort((a, b) => (a.avgQuizScore ?? 100) - (b.avgQuizScore ?? 100))[0]
      : null;

  const leaderboard = allUsers
    .map((u) => {
      const s = summarizeUserStats(u.id, allDecks, allSessions);
      return {
        userId: u.id,
        username: u.username,
        isMe: u.id === userId,
        totalItemsStudied: s.totalItemsStudied,
        avgQuizScore: s.avgQuizScore,
        streakDays: s.streakDays,
        sessionsCount: s.sessionsCount,
      };
    })
    .sort((a, b) => b.totalItemsStudied - a.totalItemsStudied || b.avgQuizScore - a.avgQuizScore)
    .slice(0, 10);

  res.json({
    summary: {
      ...myStats,
      totalFlashcards,
      totalQuestions,
      hardestDeck,
    },
    dailyActivity,
    deckBreakdown,
    leaderboard,
  });
});

app.get('/api/decks', auth, async (req: any, res) => {
  const decks = await db.orm.public.Deck.where({ authorId: req.user.userId }).all();
  const flashcards = await db.orm.public.Flashcard.all();
  const questions = await db.orm.public.QuizQuestion.all();

  const result = decks.map((deck) => ({
    ...deck,
    flashcardsCount: flashcards.filter((f) => f.deckId === deck.id).length,
    questionsCount: questions.filter((q) => q.deckId === deck.id).length,
  }));

  res.json(result);
});

app.post('/api/decks', auth, async (req: any, res) => {
  const deck = await db.orm.public.Deck.create({
    name: req.body.name,
    authorId: req.user.userId,
    isPublic: false,
    isCloned: false,
  });
  res.json(deck);
});

app.delete('/api/decks/:id', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const deck = await db.orm.public.Deck.where({ id }).first();

  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(404).json({ error: 'Nie znaleziono zestawu.' });
  }

  await db.orm.public.Deck.where({ id }).delete();
  res.json({ deleted: true });
});

app.patch('/api/decks/:id/publish', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const deck = await db.orm.public.Deck.where({ id }).first();

  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(404).json({ error: 'Nie znaleziono zestawu.' });
  }

  if (deck.isCloned) {
    return res.status(403).json({ error: 'Nie można publikować zestawów pobranych z bazy publicznej.' });
  }

  const updated = await db.orm.public.Deck.where({ id }).update({
    isPublic: !deck.isPublic,
  });

  res.json(updated);
});

app.get('/api/public/decks', auth, async (req: any, res) => {
  const publicDecks = await db.orm.public.Deck.where({ isPublic: true }).all();
  const allDecks = await db.orm.public.Deck.all();
  const myDecks = allDecks.filter((d) => d.authorId === req.user.userId);
  const users = await db.orm.public.User.all();
  const flashcards = await db.orm.public.Flashcard.all();
  const questions = await db.orm.public.QuizQuestion.all();

  const result = publicDecks.map((deck) => {
    const author = users.find((u) => u.id === deck.authorId);
    const isOwn = deck.authorId === req.user.userId;
    const alreadyDownloaded = myDecks.some((d) => d.sourceDeckId === deck.id);
    const downloadsCount = allDecks.filter((d) => d.sourceDeckId === deck.id).length;
    return {
      ...deck,
      authorUsername: author ? author.username : 'Nieznany autor',
      isOwn,
      alreadyDownloaded,
      downloadsCount,
      flashcardsCount: flashcards.filter((f) => f.deckId === deck.id).length,
      questionsCount: questions.filter((q) => q.deckId === deck.id).length,
    };
  });

  res.json(result);
});

app.post('/api/public/decks/:id/clone', auth, async (req: any, res) => {
  const sourceId = Number(req.params.id);
  const sourceDeck = await db.orm.public.Deck.where({ id: sourceId }).first();

  if (!sourceDeck || !sourceDeck.isPublic) {
    return res.status(404).json({ error: 'Zestaw nie jest dostępny publicznie.' });
  }

  if (sourceDeck.authorId === req.user.userId) {
    return res.status(400).json({ error: 'To jest Twój własny zestaw.' });
  }

  const existingClone = await db.orm.public.Deck.where({
    authorId: req.user.userId,
    sourceDeckId: sourceId,
  }).first();

  if (existingClone) {
    return res.status(409).json({ error: 'Ten zestaw znajduje się już w Twoich taliach.' });
  }

  const sourceAuthor = await db.orm.public.User.where({ id: sourceDeck.authorId }).first();

  const newDeck = await db.orm.public.Deck.create({
    name: sourceDeck.name,
    authorId: req.user.userId,
    isPublic: false,
    isCloned: true,
    originalAuthor: sourceAuthor ? sourceAuthor.username : 'Nieznany autor',
    sourceDeckId: sourceId,
  });

  const sourceCards = await db.orm.public.Flashcard.where({ deckId: sourceId }).all();
  for (const card of sourceCards) {
    await db.orm.public.Flashcard.create({
      front: card.front,
      back: card.back,
      deckId: newDeck.id,
    });
  }

  const sourceQuestions = await db.orm.public.QuizQuestion.where({ deckId: sourceId }).all();
  for (const q of sourceQuestions) {
    await db.orm.public.QuizQuestion.create({
      question: q.question,
      optionA: q.optionA,
      optionB: q.optionB,
      optionC: q.optionC,
      optionD: q.optionD,
      correctOption: q.correctOption,
      deckId: newDeck.id,
    });
  }

  res.json(newDeck);
});

app.get('/api/decks/:deckId/flashcards', auth, async (req, res) => {
  const deckId = Number(req.params.deckId);
  const flashcards = await db.orm.public.Flashcard.where({ deckId }).all();
  res.json(flashcards);
});

app.post('/api/flashcards', auth, async (req: any, res) => {
  const deckId = Number(req.body.deckId);
  const deck = await db.orm.public.Deck.where({ id: deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  const card = await db.orm.public.Flashcard.create({
    front: req.body.front,
    back: req.body.back,
    deckId,
  });
  res.json(card);
});

app.put('/api/flashcards/:id', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const card = await db.orm.public.Flashcard.where({ id }).first();
  if (!card) {
    return res.status(404).json({ error: 'Nie znaleziono fiszki.' });
  }

  const deck = await db.orm.public.Deck.where({ id: card.deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  const updated = await db.orm.public.Flashcard.where({ id }).update({
    front: req.body.front,
    back: req.body.back,
  });
  res.json(updated);
});

app.delete('/api/flashcards/:id', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const card = await db.orm.public.Flashcard.where({ id }).first();
  if (!card) {
    return res.status(404).json({ error: 'Nie znaleziono fiszki.' });
  }

  const deck = await db.orm.public.Deck.where({ id: card.deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  await db.orm.public.Flashcard.where({ id }).delete();
  res.json({ deleted: true });
});

app.get('/api/decks/:deckId/questions', auth, async (req, res) => {
  const deckId = Number(req.params.deckId);
  const questions = await db.orm.public.QuizQuestion.where({ deckId }).all();
  res.json(questions);
});

app.post('/api/questions', auth, async (req: any, res) => {
  const deckId = Number(req.body.deckId);
  const deck = await db.orm.public.Deck.where({ id: deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  const question = await db.orm.public.QuizQuestion.create({
    question: req.body.question,
    optionA: req.body.optionA,
    optionB: req.body.optionB,
    optionC: req.body.optionC,
    optionD: req.body.optionD,
    correctOption: req.body.correctOption,
    deckId,
  });
  res.json(question);
});

app.put('/api/questions/:id', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const item = await db.orm.public.QuizQuestion.where({ id }).first();
  if (!item) {
    return res.status(404).json({ error: 'Nie znaleziono pytania.' });
  }

  const deck = await db.orm.public.Deck.where({ id: item.deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  const updated = await db.orm.public.QuizQuestion.where({ id }).update({
    question: req.body.question,
    optionA: req.body.optionA,
    optionB: req.body.optionB,
    optionC: req.body.optionC,
    optionD: req.body.optionD,
    correctOption: req.body.correctOption,
  });
  res.json(updated);
});

app.delete('/api/questions/:id', auth, async (req: any, res) => {
  const id = Number(req.params.id);
  const item = await db.orm.public.QuizQuestion.where({ id }).first();
  if (!item) {
    return res.status(404).json({ error: 'Nie znaleziono pytania.' });
  }

  const deck = await db.orm.public.Deck.where({ id: item.deckId }).first();
  if (!deck || deck.authorId !== req.user.userId) {
    return res.status(403).json({ error: 'Brak uprawnień.' });
  }

  await db.orm.public.QuizQuestion.where({ id }).delete();
  res.json({ deleted: true });
});

const PORT = Number(process.env['PORT']) || 3000;
app.listen(PORT, () => {
  console.log(`Serwer działa pod adresem: http://localhost:${PORT}`);
});

const PORT = Number(process.env['PORT']) || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Serwer działa na porcie: ${PORT}`);
});