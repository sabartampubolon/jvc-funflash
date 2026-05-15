import React, { useState, useEffect, useMemo } from 'react';
import { 
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut
} from 'firebase/auth';
import { 
  collection, 
  query, 
  getDocs, 
  addDoc, 
  setDoc, 
  doc, 
  getDoc,
  serverTimestamp,
  orderBy,
  limit,
  onSnapshot
} from 'firebase/firestore';
import { 
  Plus, 
  BookOpen, 
  Trophy, 
  X, 
  Check, 
  ChevronLeft, 
  RotateCcw,
  Languages,
  Mic2,
  Trash2,
  Loader2,
  LogIn
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from './lib/firebase';
import { cn } from './lib/utils';
import { FlashCard, UserProgress, Language, AppState } from './types';

// --- Shared Components ---

const Button = ({ 
  children, 
  className, 
  variant = 'primary', 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' }) => {
  const variants = {
    primary: 'bg-teal-500 text-white hover:bg-teal-600 shadow-md shadow-teal-500/20 disabled:opacity-50 disabled:cursor-not-allowed',
    secondary: 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 disabled:opacity-50',
    ghost: 'bg-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-50',
    danger: 'bg-rose-100 text-rose-600 hover:bg-rose-200 border border-rose-100 disabled:opacity-50',
    success: 'bg-teal-50 text-teal-600 hover:bg-teal-100 border border-teal-100 disabled:opacity-50'
  };

  return (
    <button 
      className={cn(
        'px-6 py-3 rounded-2xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

// --- Translations ---

const TRANSLATIONS: Record<Language, any> = {
  id: {
    appName: "Fun Flash",
    authDesc: "Kartu belajar interaktif untuk balita. Masuk untuk menyimpan progres belajar Anda.",
    signIn: "Masuk dengan Google",
    readyToLearn: "Siap Belajar?",
    pickAWay: "Pilih cara bermain dengan kartu Anda.",
    learnMode: "Mode Belajar",
    learnDesc: "Jelajahi semua kartu sesuai kecepatan Anda sendiri.",
    quickQuiz: "Kuis Cepat",
    quizDesc: "Uji ingatan Anda dengan 10 kartu acak.",
    noCards: "Anda belum menambahkan kartu apa pun. Gunakan tombol +!",
    backToStart: "Kembali ke Awal",
    allCards: "SEMUA KARTU",
    wrong: "Salah",
    right: "Benar",
    tapToFlip: "Ketuk Kartu untuk Membalik",
    quizFinished: "Kuis Selesai!",
    greatJob: "Kerja bagus! Anda belajar dengan cepat.",
    tryAgain: "Coba Lagi",
    returnHome: "Kembali ke Beranda",
    cancel: "Batal",
    newWord: "Kata Baru",
    enterWordIn: "Masukkan kata dalam",
    langNames: {
      en: "Bahasa Inggris",
      id: "Bahasa Indonesia",
      cn: "Bahasa Mandarin"
    },
    egElephant: "mis. Gajah",
    aiDesc: "AI akan secara otomatis menerjemahkan dan memberikan pengucapan untuk semua bahasa yang didukung.",
    generateCard: "Buat Kartu"
  },
  en: {
    appName: "Fun Flash",
    authDesc: "Interactive flashcards for toddlers. Log in to save your learning progress.",
    signIn: "Sign in with Google",
    readyToLearn: "Ready to Learn?",
    pickAWay: "Pick a way to play with your cards.",
    learnMode: "Learn Mode",
    learnDesc: "Explore all your cards at your own pace.",
    quickQuiz: "Quick Quiz",
    quizDesc: "Test your memory with 10 random cards.",
    noCards: "You haven't added any cards yet. Use the + button!",
    backToStart: "Back to Start",
    allCards: "ALL CARDS",
    wrong: "Wrong",
    right: "Right",
    tapToFlip: "Tap Card to Flip",
    quizFinished: "Quiz Finished!",
    greatJob: "Great job! You're learning fast.",
    tryAgain: "Try Again",
    returnHome: "Return Home",
    cancel: "Cancel",
    newWord: "New Word",
    enterWordIn: "Enter word in",
    langNames: {
      en: "English",
      id: "Indonesian",
      cn: "Mandarin"
    },
    egElephant: "e.g. Elephant",
    aiDesc: "AI will automatically translate and provide pronunciations for all supported languages.",
    generateCard: "Generate Card"
  },
  cn: {
    appName: "Fun Flash",
    authDesc: "幼儿互动闪卡。登录以保存您的学习进度。",
    signIn: "使用 Google 登录",
    readyToLearn: "准备好学习了吗？",
    pickAWay: "选择一种玩卡片的方式。",
    learnMode: "学习模式",
    learnDesc: "按照自己的节奏探索所有卡片。",
    quickQuiz: "快速测试",
    quizDesc: "通过 10 张随机卡片测试您的记忆力。",
    noCards: "您尚未添加任何卡片。请使用 + 按钮！",
    backToStart: "返回主页",
    allCards: "所有卡片",
    wrong: "错误",
    right: "正确",
    tapToFlip: "点击卡片翻转",
    quizFinished: "测试结束！",
    greatJob: "做得好！你学得很快。",
    tryAgain: "再试一次",
    returnHome: "返回主页",
    cancel: "取消",
    newWord: "新单词",
    enterWordIn: "输入单词",
    langNames: {
      en: "英语",
      id: "印尼语",
      cn: "中文"
    },
    egElephant: "例如：大象",
    aiDesc: "AI 将自动翻译并为所有支持的语言提供发音。",
    generateCard: "生成卡片"
  }
};

// --- App Component ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<AppState>('HOME');
  const [lang, setLang] = useState<Language>('id');
  const [cards, setCards] = useState<FlashCard[]>([]);
  const [progress, setProgress] = useState<Record<string, UserProgress>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showExplanation, setShowExplanation] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Quiz states
  const [quizResults, setQuizResults] = useState<{ correct: number; total: number } | null>(null);
  const [quizCards, setQuizCards] = useState<FlashCard[]>([]);

  // Add card state
  const [newCardText, setNewCardText] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const t = TRANSLATIONS[lang];

  // Handle Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Sign in failed", error);
    }
  };

  const handleSignOut = () => signOut(auth);

  // Load cards
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'cards'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const cardData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FlashCard));
      setCards(cardData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Load progress
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, `users/${user.uid}/progress`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const progressData: Record<string, UserProgress> = {};
      snapshot.docs.forEach(doc => {
        const data = doc.data() as UserProgress;
        progressData[data.cardId] = data;
      });
      setProgress(progressData);
    });

    return () => unsubscribe();
  }, [user]);

  // Filter and prioritize cards for Learn mode
  const learnCards = useMemo(() => {
    if (cards.length === 0) return [];
    
    return [...cards].sort((a, b) => {
      const progA = progress[a.id] || { difficultyScore: 0 };
      const progB = progress[b.id] || { difficultyScore: 0 };
      return (progB.difficultyScore || 0) - (progA.difficultyScore || 0);
    });
  }, [cards, progress]);

  const handleNext = () => {
    setShowExplanation(false);
    if (view === 'QUIZ') {
      if (currentIndex + 1 < quizCards.length) {
        setCurrentIndex(v => v + 1);
      } else {
        setView('RESULT');
      }
    } else {
      setCurrentIndex(v => (v + 1) % learnCards.length);
    }
  };

  const handleProgress = async (cardId: string, isCorrect: boolean) => {
    if (!user) return;
    const current = progress[cardId] || {
      cardId,
      userId: user.uid,
      correctCount: 0,
      incorrectCount: 0,
      lastSeen: Date.now(),
      difficultyScore: 1
    };

    const nextDifficulty = isCorrect 
      ? Math.max(0, current.difficultyScore - 0.2)
      : Math.min(5, current.difficultyScore + 0.5);

    try {
      await setDoc(doc(db, `users/${user.uid}/progress`, cardId), {
        ...current,
        correctCount: isCorrect ? current.correctCount + 1 : current.correctCount,
        incorrectCount: isCorrect ? current.incorrectCount : current.incorrectCount + 1,
        lastSeen: Date.now(),
        difficultyScore: nextDifficulty
      });
    } catch (e) {
      console.error("Save progress failed", e);
    }

    if (view === 'QUIZ') {
      setQuizResults(prev => ({
        correct: (prev?.correct || 0) + (isCorrect ? 1 : 0),
        total: (prev?.total || 0) + 1
      }));
    }

    handleNext();
  };

  const startQuiz = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5).slice(0, 10);
    setQuizCards(shuffled);
    setQuizResults({ correct: 0, total: 0 });
    setCurrentIndex(0);
    setView('QUIZ');
    setShowExplanation(false);
  };

  const startLearn = () => {
    setCurrentIndex(0);
    setView('LEARN');
    setShowExplanation(false);
  };

  const handleAddCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardText.trim()) return;
    
    setIsAdding(true);
    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: newCardText,
          sourceLang: lang,
          targetLangs: ['en', 'id', 'cn']
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to translate');
      }

      if (!data.translations || !data.pronunciations) {
        throw new Error('Invalid AI response format');
      }
      
      // Basic image placeholder based on keyword (In real app, use Unsplash or similar)
      const imageUrl = `https://loremflickr.com/600/400/${newCardText.toLowerCase()}?lock=${Date.now()}`;

      await addDoc(collection(db, 'cards'), {
        translations: data.translations,
        pronunciations: data.pronunciations,
        imageUrl,
        createdAt: Date.now()
      });

      setNewCardText('');
      setView('HOME');
    } catch (error: any) {
      console.error(error);
      alert(error?.message || 'Failed to add card');
    } finally {
      setIsAdding(false);
    }
  };

  // --- Render Views ---

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-8 text-center space-y-8">
        <div className="w-24 h-24 bg-teal-50 text-teal-600 rounded-3xl flex items-center justify-center shadow-xl shadow-teal-500/10">
          <Languages size={48} strokeWidth={2.5} />
        </div>
        <div className="space-y-3">
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">{t.appName}</h1>
          <p className="text-slate-500 max-w-xs mx-auto">{t.authDesc}</p>
        </div>
        <Button onClick={handleSignIn} className="w-full max-w-xs py-4 text-lg">
          <LogIn className="w-6 h-6" /> {t.signIn}
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-teal-100 selection:text-teal-900 flex flex-col">
      {/* Header */}
      <header className="h-[72px] bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center">
            <Languages size={24} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">
              {t.appName}
            </h1>
          </div>
        </div>
        
        <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-200 shadow-sm">
          {(['id', 'en', 'cn'] as Language[]).map((l) => (
            <button
               key={l}
               onClick={() => setLang(l)}
               className={cn(
                 'w-12 h-9 flex items-center justify-center text-xl rounded-lg transition-all',
                 lang === l ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-slate-200'
               )}
            >
              <span className={cn(lang !== l && "grayscale opacity-50")}>
                {l === 'id' ? '🇮🇩' : l === 'en' ? '🇺🇸' : '🇨🇳'}
              </span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-8 relative flex flex-col">
        <AnimatePresence mode="wait">
          {view === 'HOME' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-8 py-12"
            >
              <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold text-slate-800">{t.readyToLearn}</h2>
                <p className="text-slate-500">{t.pickAWay}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={startLearn}
                  className="group relative overflow-hidden bg-white p-8 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md hover:border-teal-200 transition-all text-center flex flex-col items-center justify-center"
                >
                  <div className="relative z-10 w-full flex flex-col items-center">
                    <div className="w-20 h-20 bg-teal-50 text-teal-600 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <BookOpen className="w-10 h-10" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800 leading-tight">{t.learnMode}</h3>
                  </div>
                  <div className="absolute top-0 right-0 p-4 text-slate-50 opacity-0 group-hover:opacity-100 transition-opacity">
                    <BookOpen size={80} strokeWidth={0.5} />
                  </div>
                </button>

                <button 
                  onClick={startQuiz}
                  className="group relative overflow-hidden bg-white p-8 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md hover:border-teal-200 transition-all text-center flex flex-col items-center justify-center"
                >
                  <div className="relative z-10 w-full flex flex-col items-center">
                    <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Trophy className="w-10 h-10" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800 leading-tight">{t.quickQuiz}</h3>
                  </div>
                  <div className="absolute top-0 right-0 p-4 text-slate-50 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trophy size={80} strokeWidth={0.5} />
                  </div>
                </button>
              </div>

              {cards.length === 0 && !loading && (
                <div className="p-8 text-center bg-slate-100 rounded-3xl border-2 border-dashed border-slate-200">
                  <p className="text-slate-400 text-sm">{t.noCards}</p>
                </div>
              )}
            </motion.div>
          )}

          {(view === 'LEARN' || view === 'QUIZ') && (
            <motion.div 
              key="active-view"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6 flex flex-col"
            >
              <div className="flex items-center justify-between pointer-events-auto">
                <button 
                  onClick={() => setView('HOME')} 
                  className="flex items-center gap-2 text-slate-700 font-bold text-sm hover:text-teal-600 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" /> {t.backToStart}
                </button>
                
                {view === 'QUIZ' ? (
                  <div className="flex gap-3">
                    <div className="px-3 py-1 rounded-full text-xs font-bold text-teal-600 border border-teal-500/30 bg-teal-50">
                      ✓ {quizResults?.correct || 0}
                    </div>
                    <div className="px-3 py-1 rounded-full text-xs font-bold text-rose-600 border border-rose-500/30 bg-rose-50">
                      ✗ {(quizResults?.total || 0) - (quizResults?.correct || 0)}
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-widest bg-white border border-slate-200 px-3 py-1 rounded-full">
                    {t.allCards}
                  </div>
                )}
              </div>

              {/* Flashcard Container */}
              <div className="flex-1 flex flex-col items-center justify-center py-4">
                <div 
                  className="perspective-1000 relative h-[500px] w-full max-w-[420px] cursor-pointer group"
                  onClick={() => setShowExplanation(!showExplanation)}
                >
                  <div className={cn(
                    "relative w-full h-full transition-all duration-700 preserve-3d",
                    showExplanation ? "rotate-y-180" : ""
                  )}>
                    {/* Front: Image Only */}
                    <div className="absolute inset-0 backface-hidden bg-white rounded-[32px] shadow-2xl shadow-slate-200/50 overflow-hidden border border-slate-200 flex flex-col p-10">
                      <div className="flex-1 flex items-center justify-center">
                        <img 
                          src={(view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex])?.imageUrl} 
                          alt="Object"
                          className="max-w-full max-h-full object-contain rounded-2xl"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>

                    {/* Back: Explanation */}
                    <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white rounded-[32px] shadow-2xl shadow-slate-200/50 border border-slate-200 overflow-hidden flex flex-col items-center p-10">
                      <div className="flex-1 flex items-center justify-center">
                        <div className="w-32 h-32 rounded-full bg-teal-50 overflow-hidden flex items-center justify-center border-4 border-white shadow-inner">
                          <img 
                            src={(view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex])?.imageUrl} 
                            className="w-full h-full object-cover opacity-60 mix-blend-multiply" 
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                      
                      <div className="w-full border-t-2 border-dashed border-slate-100 pt-8 text-center space-y-6">
                        <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight capitalize">
                          {(view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex])?.translations[lang]}
                        </h2>
                        
                        <div className="space-y-4">
                          <div className="font-mono text-xl text-teal-600 font-bold tracking-[0.3em] uppercase opacity-80">
                            {(view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex])?.translations[lang].split('').join(' - ')}
                          </div>
                          <div className="text-slate-500 font-medium italic text-lg px-4 py-2 bg-slate-50 rounded-xl inline-block border border-slate-100">
                             / {(view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex])?.pronunciations[lang]} /
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Interaction Buttons */}
              <div className="flex gap-4 max-w-[420px] mx-auto w-full">
                {showExplanation ? (
                  <>
                    <Button 
                      variant="danger" 
                      className="flex-1 py-4 text-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProgress((view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex]).id, false);
                      }}
                    >
                      <X className="w-5 h-5 mr-1" /> {t.wrong}
                    </Button>
                    <Button 
                      variant="success" 
                      className="flex-1 py-4 text-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProgress((view === 'QUIZ' ? quizCards[currentIndex] : learnCards[currentIndex]).id, true);
                      }}
                    >
                      <Check className="w-5 h-5 mr-1" /> {t.right}
                    </Button>
                  </>
                ) : (
                  <div className="w-full text-center py-4 bg-white border border-slate-200 rounded-2xl shadow-sm animate-pulse">
                    <p className="text-slate-400 font-bold text-sm tracking-widest uppercase">{t.tapToFlip}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {view === 'RESULT' && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center space-y-8 py-12"
            >
              <div className="space-y-4">
                <div className="w-24 h-24 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto">
                  <Trophy size={48} />
                </div>
                <h2 className="text-3xl font-bold text-slate-800">{t.quizFinished}</h2>
                <div className="text-5xl font-black text-teal-600">
                  {quizResults?.correct} <span className="text-slate-300 text-3xl">/</span> {quizResults?.total}
                </div>
                <p className="text-slate-500">{t.greatJob}</p>
              </div>

              <div className="flex flex-col gap-3">
                <Button onClick={startQuiz} className="w-full py-4">
                  <RotateCcw className="w-5 h-5" /> {t.tryAgain}
                </Button>
                <Button variant="secondary" onClick={() => setView('HOME')} className="w-full py-4">
                  {t.returnHome}
                </Button>
              </div>
            </motion.div>
          )}

          {view === 'ADD' && (
            <motion.div 
              key="add"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setView('HOME')} className="px-2">
                  <ChevronLeft className="w-5 h-5" /> {t.cancel}
                </Button>
                <h2 className="text-lg font-bold">{t.newWord}</h2>
                <div className="w-10" />
              </div>

              <form onSubmit={handleAddCard} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-slate-500 uppercase tracking-widest">
                    {t.enterWordIn} {t.langNames[lang]}
                  </label>
                  <input
                    autoFocus
                    value={newCardText}
                    onChange={(e) => setNewCardText(e.target.value)}
                    className="w-full p-4 text-2xl font-bold bg-white border-2 border-slate-200 rounded-2xl focus:border-teal-500 focus:outline-none transition-colors"
                    placeholder={t.egElephant}
                  />
                  <p className="text-xs text-slate-400">
                    {t.aiDesc}
                  </p>
                </div>

                <Button 
                  disabled={isAdding || !newCardText}
                  className="w-full py-4 text-lg"
                >
                  {isAdding ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <>{t.generateCard}</>
                  )}
                </Button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Floating Add Button */}
      {view === 'HOME' && (
        <button 
          onClick={() => setView('ADD')}
          className="fixed bottom-8 right-8 w-16 h-16 bg-teal-500 text-white rounded-full shadow-lg shadow-teal-500/40 hover:scale-110 active:scale-95 transition-all flex items-center justify-center z-50 border-4 border-white"
        >
          <Plus className="w-8 h-8" />
        </button>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        .perspective-1000 { perspective: 1000px; }
        .preserve-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
        .rotate-y-180 { transform: rotateY(180deg); }
      `}} />
    </div>
  );
}
