import { isSupabaseConfigured } from "./supabase-rest";
import * as sqliteDb from "./db-sqlite";
import * as supabaseDb from "./db-supabase";

function backend() {
  return isSupabaseConfigured() ? supabaseDb : sqliteDb;
}

export const getSettings: typeof sqliteDb.getSettings = (...args) =>
  backend().getSettings(...args);

export const updateSettings: typeof sqliteDb.updateSettings = (...args) =>
  backend().updateSettings(...args);

export const listRooms: typeof sqliteDb.listRooms = (...args) =>
  backend().listRooms(...args);

export const getRoomById: typeof sqliteDb.getRoomById = (...args) =>
  backend().getRoomById(...args);

export const isRoomAvailableForDates: typeof sqliteDb.isRoomAvailableForDates = (
  ...args
) => backend().isRoomAvailableForDates(...args);

export const listAvailableRoomIds: typeof sqliteDb.listAvailableRoomIds = (
  ...args
) => backend().listAvailableRoomIds(...args);

export const createRoom: typeof sqliteDb.createRoom = (...args) =>
  backend().createRoom(...args);

export const updateRoom: typeof sqliteDb.updateRoom = (...args) =>
  backend().updateRoom(...args);

export const deleteRoom: typeof sqliteDb.deleteRoom = (...args) =>
  backend().deleteRoom(...args);

export const listGuests: typeof sqliteDb.listGuests = (...args) =>
  backend().listGuests(...args);

export const getGuestById: typeof sqliteDb.getGuestById = (...args) =>
  backend().getGuestById(...args);

export const upsertGuestByEmail: typeof sqliteDb.upsertGuestByEmail = (
  ...args
) => backend().upsertGuestByEmail(...args);

export const updateGuest: typeof sqliteDb.updateGuest = (...args) =>
  backend().updateGuest(...args);

export const listReservations: typeof sqliteDb.listReservations = (...args) =>
  backend().listReservations(...args);

export const createReservation: typeof sqliteDb.createReservation = (...args) =>
  backend().createReservation(...args);

export const getReservationByCode: typeof sqliteDb.getReservationByCode = (
  ...args
) => backend().getReservationByCode(...args);

export const listPaymentsForReservation: typeof sqliteDb.listPaymentsForReservation =
  (...args) => backend().listPaymentsForReservation(...args);

export const processReservationPayment: typeof sqliteDb.processReservationPayment =
  (...args) => backend().processReservationPayment(...args);

export const updateReservationStatus: typeof sqliteDb.updateReservationStatus = (
  ...args
) => backend().updateReservationStatus(...args);

export const verifyAdminCredentials: typeof sqliteDb.verifyAdminCredentials = (
  ...args
) => backend().verifyAdminCredentials(...args);

export const subscribeWhatsApp: typeof sqliteDb.subscribeWhatsApp = (...args) =>
  backend().subscribeWhatsApp(...args);

export const getDashboardMetrics: typeof sqliteDb.getDashboardMetrics = (
  ...args
) => backend().getDashboardMetrics(...args);
