import { Schema, model } from 'mongoose';

export interface AdminDoc {
  email: string;
  /** bcrypt hash - the real password is never stored. */
  passwordHash: string;
}

const adminSchema = new Schema<AdminDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

export const Admin = model<AdminDoc>('Admin', adminSchema);
