export interface Room {
  id: string;
  room_code: string;
  cat_name: string;
  created_at: string;
}

export interface Member {
  id: string;
  room_id: string;
  display_name: string;
  push_subscription: PushSubscriptionJSON | null;
  created_at: string;
}

export interface FeedingLog {
  id: string;
  room_id: string;
  member_id: string;
  fed_at: string;
  note: string | null;
}

export interface FeedingLogWithMember extends FeedingLog {
  members: Pick<Member, 'display_name'>;
}

export interface PushSubscriptionJSON {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface StoredRoom {
  room_code: string;
  member_id: string;
}
