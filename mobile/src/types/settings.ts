export type AccountProfile = {
  id: string | number;
  username: string;
  email: string;
};

export type AccountSummary = {
  totalRooms: number;
  totalDevices: number;
};

export type AccountMeResponse = {
  data?: {
    profile?: AccountProfile;
    summary?: AccountSummary;
  };
};

export type UpdateProfileResponse = {
  data?: {
    profile?: AccountProfile;
  };
};

export type ChangePasswordResponse = {
  data?: {
    success?: boolean;
  };
};