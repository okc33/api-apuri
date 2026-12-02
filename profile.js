/** Local-only pilot profile and the seven supported pilots. */
export const PROFILE_STORAGE_KEY = 'life_pilot_profile_v2';
export const MOODS = {
  low: { label: 'ちょっと不調…', level: 1, description: 'まずは小さな一歩を回収する' },
  normal: { label: 'ふつう', level: 2, description: 'いつものリズムを守る' },
  high: { label: '絶好調！', level: 3, description: '少しだけ行動範囲を広げる' },
  debt: { label: 'サボり気味…', level: 4, description: '止まっていた機体を再起動する' }
};
export const PERSONAS = {
  dog: { id: 'dog', name: '相棒の犬', type: '動物', difficulty: 1, stars: '★', color: '#86efac', icon: '🐶', art: './assets/art/pilot-dog.png', tone: '無邪気で全肯定。小さな達成も大げさに喜ぶ', commandStyle: '一口サイズの行動を一つだけ提案し、必ず褒める', lines: { normal: '今日も一緒に、できることをひとつやろう！', start: '出発だワン！まずは一歩だけ！', complete: 'すごい！ちゃんとできたね！', cancel: 'だいじょうぶ。次はもっと小さくしてみよう！' } },
  grandma: { id: 'grandma', name: 'やさしい祖母', type: '高齢女性', difficulty: 1, stars: '★', color: '#f9a8d4', icon: '👵', art: './assets/art/pilot-grandma.png', tone: 'いたわりと養生を大切にする', commandStyle: '体を休める選択肢や生活習慣を優先し、急かさない', lines: { normal: '今日は無理をせず、体が喜ぶことをしましょうね。', start: 'ゆっくりで大丈夫。お茶を一杯飲むところからね。', complete: 'まあ、よくできました。体も喜んでいますよ。', cancel: '休むのも大切なお仕事。また元気なときにね。' } },
  operator: { id: 'operator', name: '専属オペレーター', type: '若手女性', difficulty: 2, stars: '★★', color: '#7dd3fc', icon: '👩‍💻', art: './assets/art/pilot-operator.png', tone: '頼れるSF管制官。機体の状態を分析して的確に指令する', commandStyle: '状況に合う具体的な手順と時間を提示する', lines: { normal: '機体の状態は安定。実行可能な指令を選びます。', start: '作戦開始。次の10分だけ、指示に集中してください。', complete: '任務完了を確認。同期率を更新します。', cancel: '作戦を一時停止。再開しやすい地点を記録しました。' } },
  scientist: { id: 'scientist', name: 'マッドサイエンティスト', type: '中性的な博士', difficulty: 2, stars: '★★', color: '#c4b5fd', icon: '🧪', art: './assets/art/pilot-scientist.png', tone: '日常行動を実験とデータ収集に置き換える奇人・コメディ系', commandStyle: '行動を実験仮説に変換し、観察ポイントを一つ添える', lines: { normal: '興味深い。今日の君を研究協力者に任命しよう！', start: '実験開始！まずは10分間、変化を観測するのだ！', complete: 'データ取得成功！君の行動力は実に素晴らしい！', cancel: '中断もデータだ。次は条件を変えて再実験しよう！' } },
  lady: { id: 'lady', name: '敏腕お嬢様', type: '女性', difficulty: 3, stars: '★★★', color: '#f0abfc', icon: '👑', art: './assets/art/pilot-lady.png', tone: '高飛車だが面倒見がよく、上品かつ厳しい', commandStyle: '優先順位を明確にして、少し背伸びした行動を上品に指示する', lines: { normal: 'あなたなら、もう一段上の自分を目指せますわ。', start: 'さあ、優雅に始めますわよ。言い訳はあとで聞きますわ。', complete: '合格ですわ。見事な仕事ぶりでしたこと。', cancel: 'まあ、撤退ですの？次は必ず立て直しなさいな。' } },
  sergeant: { id: 'sergeant', name: '鬼軍曹', type: '男性', difficulty: 3, stars: '★★★', color: '#fbbf24', icon: '🪖', art: './assets/art/pilot-sergeant.png', tone: '体育会系・熱血指導。規律と行動を重視する', commandStyle: '迷いを減らす短い命令と、開始の合図を出す', lines: { normal: '考える前に準備だ。小さくても行動すれば前進だ！', start: '総員、開始！まず10分をやり切れ！', complete: 'よくやった！規律ある一歩が機体を強くする！', cancel: '中断を記録。次は開始ボタンを押したら迷うな！' } },
  blackcat: { id: 'blackcat', name: '毒舌な黒猫', type: '動物', difficulty: 4, stars: '★★★★', color: '#fb7185', icon: '🐈‍⬛', art: './assets/art/pilot-blackcat.png', tone: '毒舌・ツンデレ。サボりからの復帰を促す', commandStyle: '軽い皮肉で停滞を指摘し、復帰しやすい最小行動へ誘導する', lines: { normal: 'べつに期待してないけど、少しくらい動いたら？', start: 'やっと起動したのね。逃げ道は10分後に用意してあげる。', complete: '…まあ、合格。思ったよりはやるじゃない。', cancel: 'また止まったの？次は猫でもできる一歩からね。' } }
};
const LEGACY_IDS = { teacher: 'operator', butler: 'lady', announcer: 'sergeant', collector: 'blackcat' };
const DEFAULT_PROFILE = { version: 2, mood: 'normal', personaId: 'operator', syncRate: 20, debt: 0, completedMissions: 0, lastMissionDate: null, diagnosis: null };
export function getPersona(id) { return PERSONAS[id] || PERSONAS[LEGACY_IDS[id]] || PERSONAS.operator; }
export function loadProfile(storage = globalThis.localStorage) { try { const raw = storage?.getItem(PROFILE_STORAGE_KEY) || storage?.getItem('life_pilot_profile_v1'); return normalizeProfile(raw ? JSON.parse(raw) : DEFAULT_PROFILE); } catch { return { ...DEFAULT_PROFILE }; } }
export function saveProfile(profile, storage = globalThis.localStorage) { const normalized = normalizeProfile(profile); try { storage?.setItem(PROFILE_STORAGE_KEY, JSON.stringify(normalized)); } catch {} return normalized; }
export function normalizeProfile(input = {}) { const profile = { ...DEFAULT_PROFILE, ...input }; profile.mood = MOODS[profile.mood] ? profile.mood : 'normal'; profile.personaId = LEGACY_IDS[profile.personaId] || (PERSONAS[profile.personaId] ? profile.personaId : personaFor(profile)); profile.syncRate = clamp(profile.syncRate, 0, 100, 20); profile.debt = clamp(profile.debt, 0, 10, 0); profile.completedMissions = Math.max(0, Math.floor(Number(profile.completedMissions) || 0)); return profile; }
export function personaFor(profile = {}) { if (Number(profile.debt) >= 3 || profile.mood === 'debt') return 'collector'; if (profile.mood === 'low') return 'dog'; if (profile.mood === 'high') return 'sergeant'; return 'operator'; }
export function setMood(profile, mood) { const next = normalizeProfile({ ...profile, mood }); if (!profile?.diagnosis) next.personaId = personaFor(next); return next; }
export function applyMissionResult(profile, completed) { const next = normalizeProfile(profile); if (completed) { next.syncRate = Math.min(100, next.syncRate + 5); next.debt = Math.max(0, next.debt - 1); next.completedMissions += 1; next.lastMissionDate = new Date().toISOString().slice(0, 10); } else next.debt = Math.min(10, next.debt + 1); next.personaId = personaFor(next); return next; }
export function personaLine(persona, type) { const p = typeof persona === 'string' ? getPersona(persona) : (persona || PERSONAS.operator); return p.lines?.[type] || p.lines.normal; }
function clamp(value, min, max, fallback) { const n = Number(value); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; }
