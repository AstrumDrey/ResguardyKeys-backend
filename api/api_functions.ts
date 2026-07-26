import bcrypt from "bcrypt";
import crypto from "crypto";
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import {
    sendPinChangeCode,
    sendEmailChangeLink,
    sendVerificationEmail as sendMailVerificationEmail,
    sendOtpCode,
    sendEmailChangeConfirmation,
} from "../middlewares/mailer";
import OTPModel from "../models_mongoDB/OTPModel";
import PasswordModel, { decryptPassword } from "../models_mongoDB/PasswordModel";
import UserModel from "../models_mongoDB/UserModel";

const getSecretKey = () => process.env.SECRET_KEY!;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isValidPin = (pin: string): { valid: boolean; message?: string } => {
  if (pin.length < 6) {
    return { valid: false, message: "El PIN debe tener al menos 6 dígitos" };
  }
  if (/^(\d)\1{3,}$/.test(pin)) {
    return { valid: false, message: "El PIN no puede tener todos los dígitos iguales" };
  }
  let ascSeq = true;
  for (let i = 1; i < pin.length; i++) {
    if ((parseInt(pin[i]) - parseInt(pin[i - 1]) + 10) % 10 !== 1) {
      ascSeq = false;
      break;
    }
  }
  if (ascSeq) return { valid: false, message: "El PIN no puede ser secuencial" };

  let descSeq = true;
  for (let i = 1; i < pin.length; i++) {
    if ((parseInt(pin[i - 1]) - parseInt(pin[i]) + 10) % 10 !== 1) {
      descSeq = false;
      break;
    }
  }
  if (descSeq) return { valid: false, message: "El PIN no puede ser secuencial" };

  return { valid: true };
};

interface CustomRequest extends Request {
  userId?: string;
}

interface EmailChangePayload {
  id: string;
  currentEmail: string;
  newEmail: string;
  timestamp: number;
}


export const requestPinChangePublic = async (req: Request, res: Response) => {
  const { userOrEmail } = req.body;

  if (!userOrEmail) {
    res.status(400).json({ message: "Se requiere usuario o correo electrónico" });
    return;
  }

  try {
    const user = await UserModel.findOne({
      $or: [
        { username: new RegExp(`^${escapeRegex(userOrEmail)}$`, "i") },
        { email: new RegExp(`^${escapeRegex(userOrEmail)}$`, "i") },
      ],
    });

    if (!user) {
      res.status(200).json({
        message: "Si el usuario o correo existe, recibirás un correo con instrucciones.",
      });
      return;
    }

    const existingOtp = await OTPModel.findOne({
      userId: user._id,
      expiresTime: { $gt: new Date() },
    });

    if (existingOtp) {
      const remainingMinutes = Math.ceil(
        (existingOtp.expiresTime.getTime() - Date.now()) / (1000 * 60),
      );
      res.status(429).json({
        message: `Ya hay una solicitud activa. Espera ${remainingMinutes} minutos o revisa tu correo.`,
        canResend: false,
      });
      return;
    }

    const token = crypto.randomInt(100000, 999999).toString();
    const expiration = new Date(Date.now() + 15 * 60 * 1000);

    await OTPModel.create({
      userId: user._id,
      code: token,
      expiresTime: expiration,
    });

    await sendPinChangeCode(user.email, token);

    res.status(200).json({
      message: "Si el usuario o correo existe, recibirás un correo con instrucciones.",
    });
    return;
  } catch (error) {
    console.error("Error en requestPinChangePublic:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};


export const verifyRecoveryCode = async (req: Request, res: Response) => {
  const { code } = req.body;

  if (!code) {
    res.status(400).json({ success: false, message: "El código es requerido" });
    return;
  }

  try {
    const otpRecords = await OTPModel.find({
      expiresTime: { $gt: new Date() },
    }).populate<{ userId: { _id: mongoose.Types.ObjectId; email: string; pin: string } }>("userId");

    for (const record of otpRecords) {
      const match = await bcrypt.compare(code.toString(), record.code);
      if (match) {
        res.status(200).json({
          success: true,
          message: "Código verificado correctamente",
          token: code,
          email: record.userId.email,
        });
        return;
      }
    }

    res.status(400).json({ success: false, message: "Código inválido o expirado" });
    return;
  } catch (error) {
    console.error("Error en verifyRecoveryCode:", error);
    res.status(500).json({ success: false, message: "Error interno del servidor" });
    return;
  }
};


export const forgotPinRequest = async (req: Request, res: Response) => {
  const { token, newPin, confirmNewPin } = req.body;

  if (!token || !newPin || !confirmNewPin) {
    res.status(400).json({
      success: false,
      message: "Todos los campos son requeridos",
      requiredFields: ["token", "newPin", "confirmNewPin"],
    });
    return;
  }

  if (newPin === token) {
    res.status(400).json({
      success: false,
      message: "El nuevo PIN no puede ser igual al token",
      field: "newPin",
    });
    return;
  }

  if (newPin !== confirmNewPin) {
    res.status(400).json({
      success: false,
      message: "Los PINs no coinciden",
      field: "confirmNewPin",
    });
    return;
  }

  const pinValidation = isValidPin(newPin);
  if (!pinValidation.valid) {
    res.status(400).json({ success: false, message: pinValidation.message });
    return;
  }

  try {
    const otpRecords = await OTPModel.find({
      expiresTime: { $gt: new Date() },
    }).populate<{ userId: { _id: mongoose.Types.ObjectId; email: string; pin: string } }>("userId");

    for (const record of otpRecords) {
      const match = await bcrypt.compare(token, record.code);
      if (match) {
        const userData = record.userId;

        if (await bcrypt.compare(newPin, userData.pin)) {
          res.status(400).json({
            success: false,
            message: "El nuevo PIN no puede ser igual al anterior",
          });
          return;
        }

        const user = await UserModel.findById(userData._id);
        if (!user) {
          res.status(404).json({ success: false, message: "Usuario no encontrado" });
          return;
        }

        user.pin = newPin;
        await user.save();
        await OTPModel.deleteOne({ _id: record._id });

        res.status(200).json({
          success: true,
          message: "PIN actualizado correctamente",
          changed: true,
        });
        return;
      }
    }

    res.status(400).json({
      success: false,
      message: "Token inválido o expirado",
      tokenStatus: "invalid",
    });
    return;
  } catch (error) {
    console.error("Error en forgotPinRequest:", error);
    res.status(500).json({
      success: false,
      message: "Error al cambiar el PIN",
    });
    return;
  }
};

export const requestPinChange = async (req: CustomRequest, res: Response) => {
  const { currentPin } = req.body;

  if (!currentPin) {
    res.status(400).json({ message: "Falta el PIN actual" });
    return;
  }

  try {
    const user = await UserModel.findById(req.userId).select("+pin");
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    const isPinValid = await bcrypt.compare(currentPin, user.pin);
    if (!isPinValid) {
      res.status(401).json({ message: "PIN actual incorrecto" });
      return;
    }

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    let otpEntry = await OTPModel.findOne({ userId: user._id });

    if (otpEntry) {
      otpEntry.code = otpCode;
      otpEntry.expiresTime = expiresAt;
    } else {
      otpEntry = new OTPModel({
        userId: user._id,
        code: otpCode,
        expiresTime: expiresAt,
      });
    }

    await otpEntry.save();
    await sendPinChangeCode(user.email, otpCode);

    res.status(200).json({
      message: "Se ha enviado un código de verificación a tu correo",
      email: user.email,
      expiresAt: expiresAt,
    });

    return;
  } catch (error) {
    console.error("Error al solicitar cambio de PIN:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const verifyPinChange = async (req: Request, res: Response) => {
  const { token } = req.params;

  try {
    const otpRecords = await OTPModel.find({
      expiresTime: { $gt: new Date() },
    }).populate<{ userId: { _id: mongoose.Types.ObjectId } }>("userId");

    for (const record of otpRecords) {
      const match = await bcrypt.compare(token as string, record.code);
      if (match) {
        const user = await UserModel.findById(record.userId._id);
        if (!user) {
          res.status(404).send("Usuario no encontrado");
          return;
        }
        user.canChangePin = true;
        await user.save();

        const html = `
                    <html>
                    <head>
                        <title>Verificación Exitosa</title>
                        <style>
                            body {
                                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                                background: linear-gradient(135deg, #1DB954 0%, #191414 100%);
                                color: white;
                                display: flex;
                                justify-content: center;
                                align-items: center;
                                height: 100vh;
                                margin: 0;
                            }
                            .container {
                                background: rgba(0, 0, 0, 0.75);
                                padding: 40px 50px;
                                border-radius: 15px;
                                text-align: center;
                                box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
                                max-width: 450px;
                            }
                            h1 {
                                font-size: 2.5rem;
                                margin-bottom: 15px;
                            }
                            p {
                                font-size: 1.2rem;
                                margin-bottom: 30px;
                            }
                            a {
                                background-color: #1DB954;
                                color: white;
                                padding: 12px 28px;
                                border-radius: 50px;
                                font-weight: 700;
                                font-size: 1rem;
                                text-decoration: none;
                                box-shadow: 0 6px 12px rgba(29, 185, 84, 0.6);
                                transition: background-color 0.3s ease;
                            }
                            a:hover {
                                background-color: #17a44a;
                            }
                        </style>
                    </head>
                    <body>
                        <div class="container">
                            <h1>¡Verificación exitosa!</h1>
                            <p>Si no solicitaste este cambio, ignora este mensaje.</p>
                            <p>Ahora puedes cambiar tu PIN desde la app.</p>
                            <p>¡Este permiso solo durará 15 minutos!</p>
                        </div>
                    </body>
                    </html>
                `;

        res.status(200).send(html);
        return;
      }
    }

    const invalidHtml = `
            <html>
            <head>
                <title>Token inválido</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        background: #f8d7da;
                        color: #721c24;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        margin: 0;
                    }
                    .container {
                        background: #f5c6cb;
                        padding: 40px;
                        border-radius: 10px;
                        box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                        text-align: center;
                        max-width: 400px;
                    }
                    h1 {
                        margin-bottom: 20px;
                    }
                    a {
                        text-decoration: none;
                        color: #721c24;
                        font-weight: bold;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>Token inválido o expirado</h1>
                    <p>El enlace que intentas usar ya no es válido. Por favor, solicita un nuevo cambio de PIN desde la app.</p>
                </div>
            </body>
            </html>
        `;

    res.status(400).send(invalidHtml);
    return;
  } catch (error) {
    console.error("Error en verifyPinChange:", error);
    res.status(500).send("Error al verificar token");
    return;
  }
};

export const changePin = async (req: CustomRequest, res: Response) => {
  const { newPin, confirmNewPin } = req.body;

  if (!newPin || !confirmNewPin) {
    res.status(400).json({ message: "Nuevo PIN y confirmación son requeridos" });
    return;
  }

  if (newPin !== confirmNewPin) {
    res.status(400).json({ message: "Los PINs no coinciden" });
    return;
  }

  const pinValidation = isValidPin(newPin);
  if (!pinValidation.valid) {
    res.status(400).json({ message: pinValidation.message });
    return;
  }

  try {
    const user = await UserModel.findById(req.userId).select("+canChangePin");
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    if (!user.canChangePin) {
      res.status(403).json({
        message: "No tienes permiso para cambiar el PIN. Completa la verificación primero.",
      });
      return;
    }

    const verificationToken = req.headers['verification-token'] as string;
    if (verificationToken) {
      try {
        jwt.verify(verificationToken, getSecretKey());
      } catch {
        res.status(403).json({ message: "Token de verificación inválido o expirado." });
        return;
      }
    }

    user.pin = newPin;
    user.canChangePin = false;
    await user.save();

    res.status(200).json({ message: "PIN actualizado correctamente" });
  } catch (error) {
    console.error("Error al cambiar el PIN:", error);
    res.status(500).json({ message: "Error al cambiar el PIN" });
    return;
  }
};

export const checkPinStatus = async (req: CustomRequest, res: Response) => {
  try {
    const user = await UserModel.findById(req.userId).select("canChangePin");
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    const pendingOTP = await OTPModel.findOne({
      userId: user._id,
      expiresTime: { $gt: new Date() },
    });

    res.status(200).json({
      canChangePin: user.canChangePin,
      hasPendingOTP: !!pendingOTP,
      expiresAt: pendingOTP?.expiresTime,
    });
  } catch (error) {
    console.error("Error al verificar estado de PIN:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const changeUsername = async (req: CustomRequest, res: Response) => {
  const { currentUsername, newUsername } = req.body;

  if (!currentUsername || !newUsername) {
    res.status(400).json({
      message: "Se requieren el nombre actual y el nuevo nombre de usuario.",
    });
    return;
  }

  if (currentUsername === newUsername) {
    res.status(400).json({
      message: "El nuevo nombre de usuario no puede ser igual al actual.",
    });
    return;
  }

  try {
    const user = await UserModel.findById(req.userId);
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }

    if (user.username !== currentUsername) {
      res.status(400).json({
        message: "El nombre de usuario actual no coincide con el registrado.",
      });
      return;
    }

    const usernameTaken = await UserModel.findOne({ username: newUsername });
    if (usernameTaken) {
      res.status(409).json({ message: "El nuevo nombre de usuario ya está en uso." });
      return;
    } else {
      user.username = newUsername;
      await user.save();
    }

    res.status(200).json({ message: "Nombre de usuario actualizado correctamente." });
    return;
  } catch (error) {
    res.status(500).json({ message: "Error interno del servidor." });
    return;
  }
};

export const createPassword = async (req: CustomRequest, res: Response) => {
  const { service, email, password, category } = req.body;
  const userId = req.userId;

  try {
    if (!service || !email || !password) {
      res.status(400).json({ message: "Faltan datos, todos los campos son obligatorios." });
      return;
    }

    const new_data = await PasswordModel.create({
      service,
      email,
      password,
      category,
      user: userId,
    });

    const user_data = await UserModel.findByIdAndUpdate(
      userId,
      { $push: { passwords: new_data._id } },
      { new: true },
    );

    if (!user_data) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    res.status(201).json({ message: new_data });
  } catch (error: any) {
    console.error("Error al crear contraseña:", error);
    if (error.name === "ValidationError") {
      const messages = Object.values(error.errors).map((e: any) => e.message).join(". ");
      res.status(400).json({ message: messages });
      return;
    }
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const getPasswords = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId;

    const data = await PasswordModel.find({ user: userId });

    const mapped_data = data.map((item) => {
      const data_object = item.toObject();
      try {
        return {
          ...data_object,
          password: decryptPassword(data_object.password),
        };
      } catch {
        return data_object;
      }
    });

    res.status(200).json(mapped_data);
  } catch (error) {
    console.error("Error en getPasswords:", error);
    res.status(404).json({ message: "No hay datos" });
    return;
  }
};

export const deletePassword = async (req: CustomRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.userId;

  try {
    const password = await PasswordModel.findOne({ _id: id, user: userId });

    if (!password) {
      res.status(404).json({ message: "Contraseña no encontrada" });
      return;
    }

    if (password.user.toString() !== userId) {
      res.status(403).json({ message: "No tienes permiso para eliminar esta contraseña" });
      return;
    }

    await PasswordModel.findOneAndDelete({
      _id: id,
      user: userId,
    });
    await UserModel.findByIdAndUpdate(userId, {
      $pull: { passwords: password._id },
    });

    res.status(200).json({ message: "Contraseña eliminada correctamente" });
  } catch (error) {
    console.error("Error al eliminar la contraseña:", error);
    res.status(500).json({ message: "Error al eliminar los datos" });
    return;
  }
};

export const updatePassword = async (req: CustomRequest, res: Response) => {
  const { id } = req.params;
  const { service, email, password, category } = req.body;
  const userId = req.userId;

  try {
    const existing = await PasswordModel.findOne({ _id: id, user: userId });
    if (!existing) {
      res.status(404).json({ message: "No se encontró el dato o no tienes permiso." });
      return;
    }

    if (service) existing.service = service;
    if (email) existing.email = email;
    if (category) existing.category = category;

    if (password && password !== existing.password) {
      existing.password = password;
    }

    await existing.save();

    const result = existing.toObject();
    try {
      result.password = decryptPassword(result.password);
    } catch (decryptError) {
      console.warn("No se pudo desencriptar (formato antiguo?):", decryptError);
    }

    res.status(200).json(result);
  } catch (error) {
    console.error("Error al actualizar:", error);
    res.status(500).json({ message: "Error al actualizar los datos" });
    return;
  }
};


export const sendVerificationEmail = async (req: Request, res: Response) => {
  const { email } = req.body;

  if (!email) {
    res.status(400).json({ message: "El correo electrónico es obligatorio." });
    return;
  }

  try {
    const user = await UserModel.findOne({ email });

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }

    if (user.emailVerified) {
      res.status(400).json({ message: "El correo electrónico ya ha sido verificado." });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    user.emailVerificationToken = token;
    await user.save();

    await sendMailVerificationEmail(user.email, token);

    res.status(200).json({ message: "Correo de verificación enviado correctamente." });
  } catch (error) {
    console.error("Error al enviar correo de verificación:", error);
    res.status(500).json({ message: "Error interno del servidor." });
    return;
  }
};


export const verifyEmail = async (req: Request, res: Response) => {
  const token = req.params.token;

  if (!token) {
    res.status(400).json({ message: "Token de verificación requerido." });
    return;
  }

  try {
    const user = await UserModel.findOne({ emailVerificationToken: token });

    if (!user) {
      res.status(404).json({ message: "Token inválido o expirado." });
      return;
    }

    if (user.emailVerified) {
      res.status(400).json({ message: "El correo electrónico ya ha sido verificado." });
      return;
    }

    user.emailVerified = true;
    user.emailVerificationToken = undefined;
    await user.save();
    const html = `
            <html>
            <head>
                <title>Verificación Exitosa</title>
                <style>
                    body {
                        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                        background: linear-gradient(135deg, #1DB954 0%, #191414 100%);
                        color: white;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        margin: 0;
                    }
                    .container {
                        background: rgba(0, 0, 0, 0.75);
                        padding: 40px 50px;
                        border-radius: 15px;
                        text-align: center;
                        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.5);
                        max-width: 450px;
                    }
                    h1 {
                        font-size: 2.5rem;
                        margin-bottom: 15px;
                    }
                    p {
                        font-size: 1.2rem;
                        margin-bottom: 30px;
                    }
                    a {
                        background-color: #1DB954;
                        color: white;
                        padding: 12px 28px;
                        border-radius: 50px;
                        font-weight: 700;
                        font-size: 1rem;
                        text-decoration: none;
                        box-shadow: 0 6px 12px rgba(29, 185, 84, 0.6);
                        transition: background-color 0.3s ease;
                    }
                    a:hover {
                        background-color: #17a44a;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <h1>¡Verificación exitosa!</h1>
                    <p>Ya puede acceder a ResguardYKeys con tus credenciales :) </p>
                </div>
            </body>
            </html>
        `;
    res.status(200).send(html);
  } catch (error) {
    console.error("Error al verificar email:", error);
    res.status(500).json({ message: "Error interno del servidor." });
    return;
  }
};

export const registerUser = async (req: Request, res: Response) => {
  const { username, email, pin } = req.body;

  try {
    if (!email || !pin) {
      res.status(400).json({ message: "Todos los campos son obligatorios" });
      return;
    }

    const pinValidation = isValidPin(pin);
    if (!pinValidation.valid) {
      res.status(400).json({ message: pinValidation.message });
      return;
    }

    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      res.status(400).json({
        message: "Este correo electrónico ya está registrado",
      });
      return;
    }

    const newUser = await UserModel.create({
      username: username || '',
      email,
      pin,
      passwords: [],
    });

    const verificationToken = jwt.sign({ userId: newUser._id }, getSecretKey(), {
      expiresIn: "24h",
    });

    newUser.emailVerificationToken = verificationToken;
    await newUser.save();

    try {
      await sendMailVerificationEmail(email, verificationToken);
    } catch (err) {
      console.error("Error al enviar email de verificación:", err);
      await UserModel.findByIdAndDelete(newUser._id);
      res.status(500).json({ message: "Error al enviar email de verificación" });
      return;
    }

    const authToken = jwt.sign({ userId: newUser._id }, getSecretKey(), {
      expiresIn: "24h",
    });

    res.status(201).json({
      message: "Usuario creado con éxito. Por favor verifica tu correo electrónico.",
      token: authToken,
      user: {
        username: newUser.username,
        email: newUser.email,
        emailVerified: newUser.emailVerified,
      },
    });
    return;
  } catch (error) {
    console.error("Error al registrar usuario:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};


export const loginUser = async (req: CustomRequest, res: Response) => {
  try {
    const { email, pin } = req.body;

    if (!email || !pin) {
      res.status(400).json({ message: "Todos los campos son obligatorios" });
      return;
    }

    const user = await UserModel.findOne({ email });
    if (!user) {
      res.status(401).json({ message: "Credenciales inválidas" });
      return;
    }

    if (!user.emailVerified) {
      res.status(403).json({
        message: "Tu cuenta no ha sido verificada. Por favor revisa tu correo electrónico.",
        needsVerification: true,
        email: user.email,
      });
      return;
    }

    if (user.accountLocked_until && user.accountLocked_until > new Date()) {
      const remainingTime = Math.ceil(
        (user.accountLocked_until.getTime() - Date.now()) / (1000 * 60),
      );
      res.status(403).json({
        message: `Cuenta bloqueada temporalmente. Inténtelo de nuevo en ${remainingTime} minutos.`,
      });
      return;
    }

    const validPin = await bcrypt.compare(pin, user.pin);
    if (!validPin) {
      await UserModel.updateOne(
        { _id: user._id },
        { $inc: { failedLoginAttempts: 1 } }
      );

      const updatedUser = await UserModel.findById(user._id);

      if (updatedUser && (updatedUser.failedLoginAttempts ?? 0) >= 5) {
        await UserModel.updateOne(
          { _id: user._id },
          { $set: { accountLocked_until: new Date(Date.now() + 60 * 60 * 1000) } }
        );
        res.status(403).json({
          message: "Demasiados intentos fallidos. Su cuenta ha sido bloqueada por 1 hora.",
        });
        return;
      }

      res.status(401).json({
        message: "Credenciales inválidas",
      });
      return;
    }

    user.accountLocked_until = null;
    user.failedLoginAttempts = 0;
    await user.save();

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresTime = new Date(Date.now() + 5 * 60 * 1000);

    try {
      await sendOtpCode(user.email, otpCode);
    } catch (error) {
      console.error("Error al enviar OTP:", error);
      res.status(500).json({ message: "Error al enviar el OTP. Intenta de nuevo." });
      return;
    }

    await OTPModel.deleteMany({ userId: user._id });
    await OTPModel.create({ userId: user._id, code: otpCode, expiresTime });

    res.status(200).json({
      message: "OTP enviado al correo. Verifica para continuar.",
      userId: user._id,
    });
    return;
  } catch (error) {
    console.error("Error en login:", error);
    res.status(500).json({ message: "Error durante el proceso de autenticación" });
    return;
  }
};

export const verifyOtp = async (req: CustomRequest, res: Response) => {
  const { otp, userId } = req.body;

  try {
    if (!userId || !otp) {
      res.status(400).json({ message: "Faltan datos" });
      return;
    }

    const otpEntry = await OTPModel.findOne({ userId });
    if (!otpEntry) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    if (otpEntry.expiresTime < new Date()) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    const isMatch = await bcrypt.compare(otp, otpEntry.code);
    if (!isMatch) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    await OTPModel.deleteOne({ _id: otpEntry._id });

    const token = jwt.sign({ userId }, getSecretKey(), { expiresIn: "1h" });
    const refreshToken = crypto.randomBytes(40).toString("hex");
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await UserModel.findByIdAndUpdate(userId, { refreshTokenHash });

    res.status(200).json({
      message: "Verificación exitosa",
      token,
      refreshToken,
    });
  } catch (error) {
    console.error("Error en verifyOTP:", error);
    res.status(500).json({ message: "Error al verificar OTP" });
    return;
  }
};

export const verifyOtpAuth = async (
  req: CustomRequest,
  res: Response,
) => {
  const { otp } = req.body;
  const userId = req.userId;

  try {
    if (!userId || !otp) {
      res.status(400).json({ message: "Faltan datos" });
      return;
    }

    const otpEntry = await OTPModel.findOne({ userId });
    if (!otpEntry) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    if (otpEntry.expiresTime < new Date()) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    const isMatch = await bcrypt.compare(otp, otpEntry.code);
    if (!isMatch) {
      res.status(401).json({ message: "Código inválido o expirado" });
      return;
    }

    const user = await UserModel.findById(userId);

    if (user) {
      user.canChangePin = true;
      await user.save();
    }

    await OTPModel.deleteOne({ _id: otpEntry._id });

    const token = jwt.sign({ userId }, getSecretKey(), { expiresIn: "1h" });
    const refreshToken = crypto.randomBytes(40).toString("hex");
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await UserModel.findByIdAndUpdate(userId, { refreshTokenHash });

    res.status(200).json({
      message: "Verificación exitosa",
      token,
      refreshToken,
    });
  } catch (error) {
    console.error("Error en verifyOTP:", error);
    res.status(500).json({ message: "Error al verificar OTP" });
    return;
  }
};

export const resendLoginOtp = async (req: Request, res: Response) => {
  const { userId } = req.body;

  if (!userId) {
    res.status(400).json({ message: "Falta el ID de usuario" });
    return;
  }

  try {
    const user = await UserModel.findById(userId);
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }

    await OTPModel.deleteMany({ userId: user._id });

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const expiresTime = new Date(Date.now() + 5 * 60 * 1000);

    await OTPModel.create({
      userId: user._id,
      code: otpCode,
      expiresTime,
    });

    await sendOtpCode(user.email, otpCode);

    res.status(200).json({ message: "OTP reenviado correctamente" });
    return;
  } catch (error) {
    console.error("Error al reenviar OTP:", error);
    res.status(500).json({ message: "Error al reenviar OTP" });
    return;
  }
};

export const requestChangeEmail = async (req: CustomRequest, res: Response) => {
  const { currentEmail, newEmail } = req.body;

  if (!currentEmail || !newEmail) {
    res.status(400).json({
      message: "Faltan datos: currentEmail y newEmail son obligatorios.",
    });
    return;
  }

  try {
    const user = await UserModel.findById(req.userId).select(
      "+email +pendingEmail +canChangeEmail",
    );
    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }
    if (user.email.toLowerCase() !== currentEmail.toLowerCase()) {
      res.status(400).json({ message: "El email actual no coincide." });
      return;
    }

    if (currentEmail.toLowerCase() === newEmail.toLowerCase()) {
      res.status(400).json({ message: "El nuevo email debe ser diferente al actual." });
      return;
    }

    const existingUser = await UserModel.findOne({
      email: newEmail.toLowerCase(),
    });
    if (existingUser && existingUser._id.toString() !== req.userId) {
      res.status(400).json({ message: "El nuevo email ya está en uso por otra cuenta." });
      return;
    }

    const emailChangeToken = jwt.sign(
      {
        id: user._id,
        currentEmail: user.email,
        newEmail: newEmail,
        timestamp: Date.now(),
      },
      getSecretKey(),
      { expiresIn: "10m" },
    );
    user.pendingEmail = newEmail.toLowerCase();
    user.canChangeEmail = false;
    user.emailVerificationToken = emailChangeToken;
    await user.save();

    await sendEmailChangeLink(user.email, emailChangeToken, newEmail);

    res.status(200).json({
      message: `Se ha enviado un enlace de verificación a: ${user.email}`,
      newEmail: newEmail,
    });
    return;
  } catch (error) {
    console.error("Error al solicitar cambio de email:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const checkEmailStatus = async (req: CustomRequest, res: Response) => {
  try {
    const user = await UserModel.findById(req.userId).select(
      "+canChangeEmail +pendingEmail +email",
    );

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado" });
      return;
    }
    res.status(200).json({
      canChangeEmail: user.canChangeEmail,
      pendingEmail: user.pendingEmail,
      hasPendingEmail: !!user.pendingEmail,
      currentEmail: user.email,
    });
  } catch (error) {
    console.error("Error al verificar estado del email:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const verifyEmailChange = async (req: Request, res: Response) => {
  const { token } = req.params;

  if (!token) {
    res.status(400).json({ message: "Token no proporcionado." });
    return;
  }

  try {
    const decoded = jwt.verify(token as string, getSecretKey()) as EmailChangePayload;
    const { id, newEmail } = decoded;

    if (Date.now() - decoded.timestamp > 600000) {
      res.status(400).send(`
                <html>
                    <body>
                        <h1>Enlace expirado</h1>
                        <p>El enlace de verificación ha expirado. Por favor solicita un nuevo cambio de email.</p>
                    </body>
                </html>
            `);
      return;
    }

    const user = await UserModel.findById(id).select(
      "+pendingEmail +emailVerificationToken",
    );

    if (!user) {
      res.status(404).send(`
                <html>
                    <body>
                        <h1>Usuario no encontrado</h1>
                        <p>No encontramos una cuenta asociada a este enlace.</p>
                    </body>
                </html>
            `);
      return;
    }

    if (user.emailVerificationToken !== token) {
      res.status(400).send(`
                <html>
                    <body>
                        <h1>Token inválido</h1>
                        <p>El enlace de verificación no es válido.</p>
                    </body>
                </html>
            `);
      return;
    }

    if (
      !user.pendingEmail ||
      user.pendingEmail.toLowerCase() !== newEmail.toLowerCase()
    ) {
      res.status(400).send(`
                <html>
                    <body>
                        <h1>No hay cambio pendiente</h1>
                        <p>No encontramos una solicitud de cambio de email pendiente.</p>
                    </body>
                </html>
            `);
      return;
    }

    const oldEmail = user.email;

    user.email = user.pendingEmail;
    user.pendingEmail = undefined;
    user.canChangeEmail = true;
    user.emailVerified = true;
    user.emailVerificationToken = null;
    await user.save();

    sendEmailChangeConfirmation(oldEmail, user.email).catch((e) =>
      console.error("Error enviando confirmación:", e),
    );

    res.send(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Email Actualizado | ResguardYKeys</title>
            <style>
                body {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    background-color: #f5f7fa;
                    margin: 0;
                    padding: 0;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 100vh;
                    color: #333;
                }

                .container {
                    background-color: white;
                    border-radius: 12px;
                    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
                    width: 100%;
                    max-width: 500px;
                    padding: 40px;
                    text-align: center;
                    box-sizing: border-box;
                }

                .success-icon {
                    color: #1DB954;
                    font-size: 60px;
                    margin-bottom: 20px;
                }

                h1 {
                    color: #1DB954;
                    margin: 0 0 15px 0;
                    font-weight: 600;
                }

                p {
                    margin: 0 0 25px 0;
                    line-height: 1.6;
                    color: #555;
                }

                .email-change {
                    background-color: #f8f9fa;
                    border-radius: 8px;
                    padding: 15px;
                    margin: 25px 0;
                    text-align: left;
                }

                .email-row {
                    display: flex;
                    margin-bottom: 10px;
                    align-items: center;
                }

                .arrow-icon {
                    margin: 0 15px;
                    color: #1DB954;
                    font-size: 20px;
                }

                .email-address {
                    font-weight: 500;
                    color: #333;
                    word-break: break-all;
                    overflow-wrap: break-word;
                }

                .btn {
                    background-color: #1DB954;
                    color: white;
                    border: none;
                    padding: 12px 25px;
                    border-radius: 6px;
                    font-size: 16px;
                    font-weight: 500;
                    cursor: pointer;
                    text-decoration: none;
                    display: inline-block;
                    transition: background-color 0.3s;
                    width: 100%;
                    box-sizing: border-box;
                    margin-top: 15px;
                }

                .btn:hover {
                    background-color: #169c46;
                }

                .footer {
                    margin-top: 30px;
                    font-size: 12px;
                    color: #999;
                    border-top: 1px solid #eee;
                    padding-top: 20px;
                }
            </style>
            </head>
            <body>
            <div class="container">
                <div class="success-icon">✓</div>
                <h1>¡Email Actualizado!</h1>
                <p>Tu dirección de email ha sido cambiada exitosamente.</p>

                <div class="email-change">
                    <div class="email-row">
                        <div class="email-address" id="old-email"></div>
                        <div class="arrow-icon">→</div>
                        <div class="email-address" id="new-email"></div>
                    </div>
                </div>

                <p>A partir de ahora, todas las notificaciones serán enviadas a tu nueva dirección de email.</p>

                <div class="footer">
                    <p>Si no realizaste este cambio, por favor contacta a soporte inmediatamente.</p>
                </div>
            </div>

            <script>
                const token = window.location.pathname.split('/').pop();

                try {
                    const payload = token.split('.')[1];
                    const decodedPayload = JSON.parse(atob(payload));

                    document.getElementById('old-email').textContent = decodedPayload.currentEmail;
                    document.getElementById('new-email').textContent = decodedPayload.newEmail;
                } catch (e) {
                    console.error('Error al decodificar token:', e);
                }
            </script>
            </body>
            </html>
            `);
    return;
  } catch (error) {
    console.error("Error al verificar cambio de email:", error);
    res.status(400).send(`
                <html>
                    <body>
                        <h1>Error en la verificación</h1>
                        <p>${error instanceof jwt.TokenExpiredError ? "El enlace ha expirado" : "Token inválido"}</p>
                    </body>
                </html>
            `);
    return;
  }
};

export const resendEmailVerification = async (
  req: CustomRequest,
  res: Response,
) => {
  try {
    const user = await UserModel.findById(req.userId).select(
      "+email +pendingEmail",
    );

    if (!user) {
      res.status(404).json({ message: "Usuario no encontrado." });
      return;
    }

    if (!user.pendingEmail) {
      res.status(400).json({ message: "No hay cambio de email pendiente." });
      return;
    }
    const emailChangeToken = jwt.sign(
      { id: user._id, newEmail: user.pendingEmail },
      getSecretKey(),
      { expiresIn: "10m" },
    );

    user.emailVerificationToken = emailChangeToken;
    await user.save();

    await sendMailVerificationEmail(user.email, emailChangeToken);

    res.status(200).json({
      message: `Se ha reenviado el enlace de verificación a: ${user.email}`,
    });
  } catch (error) {
    console.error("Error al reenviar verificación:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};

export const refreshTokenHandler = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    res.status(400).json({ message: "Refresh token requerido" });
    return;
  }

  try {
    const users = await UserModel.find({}).select("+refreshTokenHash");
    let foundUser = null;

    for (const user of users) {
      if (user.refreshTokenHash) {
        const match = await bcrypt.compare(refreshToken, user.refreshTokenHash);
        if (match) {
          foundUser = user;
          break;
        }
      }
    }

    if (!foundUser) {
      res.status(401).json({ message: "Refresh token inválido" });
      return;
    }

    const newToken = jwt.sign({ userId: foundUser._id }, getSecretKey(), { expiresIn: "1h" });
    const newRefreshToken = crypto.randomBytes(40).toString("hex");
    const newRefreshTokenHash = await bcrypt.hash(newRefreshToken, 10);
    await UserModel.findByIdAndUpdate(foundUser._id, { refreshTokenHash: newRefreshTokenHash });

    res.status(200).json({ token: newToken, refreshToken: newRefreshToken });
    return;
  } catch (error) {
    console.error("Error al refrescar token:", error);
    res.status(500).json({ message: "Error interno del servidor" });
    return;
  }
};
