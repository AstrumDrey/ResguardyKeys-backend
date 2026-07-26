import mongoose, { Schema, Document } from 'mongoose';
import crypto from 'crypto';

const getSecretKey = () => process.env.SECRET_KEY!;

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;

export function encryptPassword(plaintext: string): string {
  const key = crypto.createHash('sha256').update(getSecretKey()).digest();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

export function decryptPassword(ciphertext: string): string {
  const key = crypto.createHash('sha256').update(getSecretKey()).digest();
  const parts = ciphertext.split(':');
  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const encrypted = parts[2];
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

interface IPassword extends Document {
    service: string;
    email: string;
    password: string;
    user: mongoose.Types.ObjectId;
    category: string[],
}

const passwordSchema = new Schema<IPassword>({
    service: { type: String, required: true },
    email: { type: String, required: true },
    password: {
        type: String,
        required: true,
        validate: {
            validator: function(password: string) {
               const doc = this as any;
               if (doc.isModified && !doc.isModified('password')) return true;
               return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()\[\]\-_=+{};:,.<>?/|\\])[A-Za-z\d!@#$%^&*()\[\]\-_=+{};:,.<>?/|\\]{8,}$/.test(password);
            },
            message: 'La contraseña debe tener mínimo 8 caracteres, mayúscula, minúscula, número y símbolo.',
        }
    },
    user: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    category: {
        type: [String],
        enum: ['Social', 'Trabajo', 'Entretenimiento', 'Otros'],
        default: ['Otros'],
    }
});

passwordSchema.pre('save', async function() {
    if (!this.isModified('password')) return;

    try {
        this.password = encryptPassword(this.password);
    } catch (error) {
        console.error('Error al encriptar la contraseña:', error);
        throw error;
    }
});

const PasswordModel = mongoose.model<IPassword>('Password', passwordSchema);
export default PasswordModel;
