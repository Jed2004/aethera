import { apiRequest } from '../../lib/api';
import type { RoomListItem } from './types';

type RoomListResponse = {
  data?: RoomListItem[];
};

export async function fetchRooms(): Promise<RoomListItem[]> {
  try {
    const response = await apiRequest<RoomListResponse>('/rooms', {
      method: 'GET',
    });

    if (!response || !Array.isArray(response.data)) {
      console.error('Invalid room list response:', response);
      throw new Error('Unable to load rooms right now. Please try again.');
    }

    return response.data;
  } catch (error) {
    console.error('fetchRooms failed:', error);
    throw new Error('Unable to load rooms right now. Please try again.');
  }
}
