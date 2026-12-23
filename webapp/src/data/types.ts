export type Session = { 
    token: string; 
    user: { 
        id: string; 
        email: string; 
        username: string; 
        avatarUri: string | null 
    } 
};
export type SetEntry = { 
    setNumber: number; 
    weight: number; 
    reps: number 
};
export type LogEntry = { 
    id: string; 
    userId: string; 
    username: string; 
    dateIso: string; 
    exerciseName: string; 
    notes: string | null; 
    visibility: Visibility;
    sets: SetEntry[] 
};
export type Paged<T> = {
     items: T[]; 
     page: number; 
     pageCount: number 
};
export type Profile = { 
    userId: string; 
    username: string; 
    avatarUri: string | null; 
    bioTag: string; 
    sport: string; 
    joinDateIso: string; 
    prs: { bench: number; squat: number; deadlift: number }; 
    followersCount: number; 
    followingCount: number; 
    isFollowing: boolean; 
    isMe: boolean;
    height: string;
    weight: string;
    age: string | null;
    fieldVisibility?: Record<string, Visibility>;
    visibility: Visibility;
};

export type Conversation = { 
    userId: string; 
    username: string; 
    avatarUri: string | null; 
    lastMessage: string; 
    lastAtIso: string; 
    unread: number 
};
export type Message = { 
    id: string; 
    fromMe: boolean; 
    body: string; 
    createdAtIso: string 
};
export type BasicOk = { 
    ok: boolean; 
    message?: string 
};
export type Exercise = {
    name: string;
    exercise_class: string;
};
export type Visibility = 'public' | 'followers' | 'private';
