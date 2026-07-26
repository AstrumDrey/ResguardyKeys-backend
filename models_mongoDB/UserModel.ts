import mongoose, { Document, Schema } from 'mongoose';
import bcrypt from 'bcrypt';

interface IUser extends Document {
    username: string,
    email: string,
    pin: string,
    passwords: mongoose.Types.ObjectId[],
    emailVerified: boolean,
    emailVerificationToken?: string | null,
    failedLoginAttempts?: number,
    accountLocked_until?: Date | null,
    canChangePin?: boolean,
    canChangeEmail?: boolean,
    pendingEmail?: string,
    refreshTokenHash?: string | null,
}

const UserSchema = new Schema<IUser>({
    username: { type: String, default: '' },
    email: { type: String, required: true, unique: true },
    pin: { type: String, required: true },
    passwords: [
        {
            type: Schema.Types.ObjectId,
            ref: "Password",
        }
    ],
    emailVerified: { type: Boolean, default: false},
    emailVerificationToken: { type: String, default: null, select: false },
    failedLoginAttempts: { type: Number, default: 0 },
    accountLocked_until: { type: Date , default: null },
    canChangePin: { type: Boolean, default: false },
    canChangeEmail: { type: Boolean, default: false },
    pendingEmail: { type: String, default: undefined },
    refreshTokenHash: { type: String, default: null, select: false },
})

UserSchema.pre('save', async function() {
  try {
    if (this.isModified('pin')) {
      const salt = await bcrypt.genSalt(10);
      this.pin = await bcrypt.hash(this.pin, salt);
    }
  } catch (error) {
    console.error('Error al hashear el PIN:', error);
    throw error;
  }
});

export default mongoose.model<IUser>('User', UserSchema);
