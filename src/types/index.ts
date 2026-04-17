export interface Household {
  id: string;
  room_code: string; // 招待コード
  created_at: string;
}

export interface Room {
  id: string;
  household_id: string;
  cat_name: string;
  created_at: string;
}

export interface Member {
  id: string;
  household_id: string;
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

// localStorage に保存する household 情報（1ユーザー=1household）
export interface StoredHousehold {
  household_id: string;
  room_code: string; // 招待コード
  member_id: string; // 名前入力前は空文字
}

// localStorage に保存する複数 household の管理構造
export interface StoredHouseholdList {
  active_household_id: string;
  households: StoredHousehold[];
}
