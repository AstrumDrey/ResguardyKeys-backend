import mongoose, { Document, Schema } from "mongoose";
import bcrypt from "bcrypt";

interface IOTP extends Document {
    userId: mongoose.Types.ObjectId;
    code: string;
    expiresTime: Date;
}

const OTPSchema = new Schema<IOTP>({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    code: { type: String, required: true },
    expiresTime: { type: Date, required: true },
});

OTPSchema.pre('save', async function () {
    if (!this.isModified('code')) return;

    try {
        const salt = await bcrypt.genSalt(10);
        this.code = await bcrypt.hash(this.code, salt);
    } catch (error) {
        console.error("Error al hashear el OTP:", error);
        throw error;
    }
});

export default mongoose.model<IOTP>("OTP", OTPSchema);
