export type SetEntry = { setNumber: number; weight: number; reps: number };

export type LogEntry = {
  id: string;
  userId: string;
  username: string;
  dateIso: string;
  exerciseName: string;
  notes: string | null;
  sets: SetEntry[];
};

export type LogInput = {
  exercise: string;
  date: string;
  notes?: string | null;
  sets: { weight: number; reps: number }[];
};

export type Paged<T> = { items: T[]; page: number; pageCount: number };

export type UserSummary = {
  userId: string;
  username: string;
  avatarUri: string | null;
  sport: string;
};

export type Profile = UserSummary & {
  bioTag: string;
  joinDateIso: string;
  prs: { bench: number; squat: number; deadlift: number };
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isMe: boolean;
};

export type Conversation = {
  userId: string;
  username: string;
  avatarUri: string | null;
  lastMessage: string;
  lastAtIso: string;
  unread: number;
};

export type Message = { id: string; fromMe: boolean; body: string; createdAtIso: string };

export type SessionUser = { id: string; email: string; username: string };
export type Session = { token: string; user: SessionUser };
export type BasicOk = { ok: boolean; message?: string };

export type DataMode = 'db' | 'mock';

// The text details of your own profile you can edit. Send only the fields you want to change.
export type ProfilePatch = { username?: string; sport?: string; bioTag?: string };

export const LOG_PAGE_SIZE = 6;

// Filter chips on the Logs view. exercise undefined means ALL.
export const LOG_FILTERS: { label: string; exercise?: string }[] = [
  { label: 'ALL' },
  { label: 'BENCH', exercise: 'Bench Press' },
  { label: 'SQUAT', exercise: 'Squat' },
  { label: 'DEADLIFT', exercise: 'Deadlift' },
];

// Every view talks to this interface. There is an HTTP implementation (database) and a mock one.
export interface Api {
  health(): Promise<boolean>;
  login(email: string, password: string): Promise<Session>;
  signup(email: string, password: string): Promise<BasicOk>;
  forgotPassword(email: string): Promise<BasicOk>;
  resendConfirmation(email: string): Promise<BasicOk>;
  resetPassword(token: string, password: string): Promise<BasicOk>;
  confirmEmail(token: string): Promise<BasicOk>;
  googleLogin(idToken: string): Promise<Session>;
  getExercises(): Promise<Exercise[]>;
  getLogDates(q: { userId?: string; exercise?: string; page: number }): Promise<Paged<string>>;
  getLogs(q: { userId?: string; exercise?: string; date?: string; from?: string; to?: string }): Promise<LogEntry[]>;
  saveLog(input: LogInput, id?: string): Promise<LogEntry>;
  deleteLog(id: string): Promise<void>;
  deleteLogsByDate(date: string): Promise<void>;
  getFeed(page: number): Promise<Paged<LogEntry>>;
  searchUsers(q: string): Promise<UserSummary[]>;
  getProfile(userId?: string): Promise<Profile>;
  getSports(): Promise<string[]>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  setAvatar(imageUri: string): Promise<Profile>;
  removeAvatar(): Promise<Profile>;
  toggleFollow(userId: string): Promise<{ isFollowing: boolean }>;
  getConversations(): Promise<Conversation[]>;
  getMessages(userId: string): Promise<Message[]>;
  sendMessage(userId: string, body: string): Promise<Message>;
}

export type Exercise = { name: string; exercise_class: string | null };
