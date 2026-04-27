import mongoose, { Schema, Document } from 'mongoose';

export interface IRoomFile {
  id: string;
  name: string;
  language: string;
  content: string;
}

export interface IRoomVersion {
  id: string;
  createdAt: Date;
  files: IRoomFile[];
}

export interface IRoom extends Document {
  roomId: string;
  name?: string;
  description?: string;
  files: IRoomFile[];
  versions: IRoomVersion[];
  messages?: Array<{ id: string; sender: string; message: string; timestamp: Date; system?: boolean }>;
  sampleUsers?: Array<{ id: string; name: string; role: string; color: string; isOnline?: boolean }>;
  createdAt: Date;
  updatedAt: Date;
}

const FileSchema = new Schema<IRoomFile>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    language: { type: String, required: true },
    content: { type: String, default: '' },
  },
  { _id: false },
);

const VersionSchema = new Schema<IRoomVersion>(
  {
    id: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    files: { type: [FileSchema], default: [] },
  },
  { _id: false },
);

const RoomSchema = new Schema<IRoom>(
  {
    roomId: { type: String, unique: true, required: true },
    name: { type: String, default: '' },
    description: { type: String, default: '' },
    files: { type: [FileSchema], default: [] },
    versions: { type: [VersionSchema], default: [] },
    messages: {
      type: [
        {
          id: { type: String, required: true },
          sender: { type: String, required: true },
          message: { type: String, required: true },
          timestamp: { type: Date, required: true },
          system: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    sampleUsers: {
      type: [
        {
          id: { type: String, required: true },
          name: { type: String, required: true },
          role: { type: String, enum: ['owner', 'editor', 'viewer'], default: 'editor' },
          color: { type: String, required: true },
          isOnline: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const RoomModel = mongoose.model<IRoom>('Room', RoomSchema);
