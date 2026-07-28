// import * as nodemailer from "nodemailer";
import { BrevoClient } from "@getbrevo/brevo";

const client = new BrevoClient({
    apiKey: process.env.BREVO_API_KEY!,
});

export const sendVerificationEmail = async (
  UserEmail: string,
  token: string,
) => {
  // const mailer = nodemailer.createTransport({
  //   host: "smtp.gmail.com",
  //   port: 587,
  //   secure: false,
  //   auth: {
  //     user: process.env.USER_GMAIL,
  //     pass: process.env.PASS_APP_GMAIL,
  //   },
  //   connectionTimeout: 30000,
  //   greetingTimeout: 15000,
  // });

  const verificationLink = `${process.env.API_URL}/api/verifica-email/${token}`;
  // const Options_mail = {
  //   from: process.env.USER_GMAIL,
  //   to: UserEmail,
  //   subject: "Verificación de registro",
  //   html: `
  //           <div style="font-family: Arial, sans-serif; line-height: 1.6;">
  //               <h2>¡Gracias por registrarte!</h2>
  //               <p>Haz clic en el siguiente enlace para verificar tu cuenta:</p>
  //               <a
  //                  href="${process.env.API_URL}/api/verifica-email/${token}"
  //                  style="display: inline-block; padding: 10px 20px; background-color: #1DB954; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;"
  //               >
  //               Verificar mi cuenta
  //               </a>
  //               <p>Si no fuiste tú quien creó esta cuenta, puedes ignorar este mensaje.</p>
  //           </div>
  //           `,
  // };
  const sendSmtpEmail = {
    sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
    to: [{ email: UserEmail }],
    subject: "Verificación de registro",
    htmlContent: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>¡Gracias por registrarte!</h2>
                <p>Haz clic en el siguiente enlace para verificar tu cuenta:</p>
                <a
                   href="${verificationLink}"
                   style="display: inline-block; padding: 10px 20px; background-color: #1DB954; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;"
                >
                Verificar mi cuenta
                </a>
                <p>Si no fuiste tú quien creó esta cuenta, puedes ignorar este mensaje.</p>
            </div>
            `,
  };
  try {
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(Options_mail);
    console.log("Correo electrónico enviado con éxito a: ", UserEmail);
  } catch (error) {
    console.error("Error al enviar el correo electrónico: ", error);
  }
};
export const sendPinChangeLink = async (UserEmail: string, token: string) => {
  // const mailer = nodemailer.createTransport({
  //   service: "gmail",
  //   auth: {
  //     user: process.env.USER_GMAIL,
  //     pass: process.env.PASS_APP_GMAIL,
  //   },
  // });
  // const Options_mail = {
  //   from: process.env.USER_GMAIL,
  //   to: UserEmail,
  //   subject: "Verificación de cambio de PIN",
  //   html: `
  //           <div style="font-family: Arial, sans-serif; line-height: 1.6;">
  //               <h2>Aviso de cambio de PIN</h2>
  //               <p>Haz clic en el siguiente enlace para verificar tu cambio de PIN:</p>
  //               <a
  //                  href="${process.env.API_URL}/api/verify-pin-change/${token}"
  //                  style="display: inline-block; padding: 10px 20px; background-color: #1DB954; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;"
  //               >
  //               Verificar mi cuenta
  //               </a>
  //               <p>Si no fuiste tú quien creó esta cuenta, puedes ignorar este mensaje.</p>
  //           </div>
  //           `,
  // };
  const verificationLink = `${process.env.API_URL}/api/verify-pin-change/${token}`;
  const sendSmtpEmail = {
    sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
    to: [{ email: UserEmail }],
    subject: "Verificación de cambio de PIN",
    htmlContent: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>Aviso de cambio de PIN</h2>
                <p>Haz clic en el siguiente enlace para verificar tu cambio de PIN:</p>
                <a
                   href="${verificationLink}"
                   style="display: inline-block; padding: 10px 20px; background-color: #1DB954; color: white; text-decoration: none; border-radius: 5px; margin-top: 10px;"
                >
                Verificar mi cuenta
                </a>
                <p>Si no fuiste tú quien creó esta cuenta, puedes ignorar este mensaje.</p>
            </div>
            `,
  };

  try {
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(Options_mail);
    console.log("Correo electrónico enviado con éxito a: ", UserEmail);
  } catch (error) {
    console.error("Error al enviar el correo electrónico: ", error);
  }
};
export const sendPinChangeCode = async (email: string, token: string) => {
  try {
    // const mailer = nodemailer.createTransport({
    //   service: "gmail",
    //   auth: {
    //     user: process.env.USER_GMAIL,
    //     pass: process.env.PASS_APP_GMAIL,
    //   },
    // });
    // const mailOptions = {
    //   from: process.env.USER_GMAIL,
    //   to: email,
    //   subject: "Código para cambiar tu PIN",
    //   html: `
    //     <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    //       <h2 style="color: #1DB954;">Cambio de PIN</h2>
    //       <p>Hemos recibido una solicitud para cambiar el PIN de tu cuenta.</p>
    //       <p>Tu código de verificación es:</p>
    //       <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; letter-spacing: 3px; margin: 20px 0;">
    //         <strong>${token}</strong>
    //       </div>
    //       <p>Este código expirará en 15 minutos.</p>
    //       <p>Si no solicitaste este cambio, por favor ignora este mensaje.</p>
    //       <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
    //       <p style="font-size: 12px; color: #777;">Este es un mensaje automático, por favor no respondas a este correo.</p>
    //     </div>
    //   `,
    // };
    const sendSmtpEmail = {
      sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
      to: [{ email }],
      subject: "Código para cambiar tu PIN",
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1DB954;">Cambio de PIN</h2>
          <p>Hemos recibido una solicitud para cambiar el PIN de tu cuenta.</p>
          <p>Tu código de verificación es:</p>
          <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; letter-spacing: 3px; margin: 20px 0;">
            <strong>${token}</strong>
          </div>
          <p>Este código expirará en 15 minutos.</p>
          <p>Si no solicitaste este cambio, por favor ignora este mensaje.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #777;">Este es un mensaje automático, por favor no respondas a este correo.</p>
        </div>
      `,
    };
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(mailOptions);
  } catch (error) {
    console.error("Error al enviar correo de verificación:", error);
    throw error;
  }
};
export const sendOtpCode = async (email: string, token: string) => {
  try {
    // const mailer = nodemailer.createTransport({
    //   service: "gmail",
    //   auth: {
    //     user: process.env.USER_GMAIL,
    //     pass: process.env.PASS_APP_GMAIL,
    //   },
    // });
    // const mailOptions = {
    //   from: process.env.USER_GMAIL,
    //   to: email,
    //   subject: "Código de acceso a ResguardYKeys",
    //   html: `
    //     <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    //       <h2 style="color: #1DB954;">Código de acceso</h2>
    //       <p>Te notificamos del acceso a ResguardYKeys, si ha sido usted siga leyendo.</p>
    //       <p>Tu código de verificación es:</p>
    //       <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; letter-spacing: 3px; margin: 20px 0;">
    //         <strong>${token}</strong>
    //       </div>
    //       <p>Este código expirará en 5 minutos.</p>
    //       <p>Si no solicitaste este acceso, por favor ignora este mensaje y realice los cambios necesarios para mantenerse seguro.</p>
    //       <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
    //       <p style="font-size: 12px; color: #777;">Este es un mensaje automático, por favor no respondas a este correo.</p>
    //     </div>
    //   `,
    // };
    const sendSmtpEmail = {
      sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
      to: [{ email }],
      subject: "Código de acceso a ResguardYKeys",
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1DB954;">Código de acceso</h2>
          <p>Te notificamos del acceso a ResguardYKeys, si ha sido usted siga leyendo.</p>
          <p>Tu código de verificación es:</p>
          <div style="background: #f5f5f5; padding: 20px; text-align: center; font-size: 24px; letter-spacing: 3px; margin: 20px 0;">
            <strong>${token}</strong>
          </div>
          <p>Este código expirará en 5 minutos.</p>
          <p>Si no solicitaste este acceso, por favor ignora este mensaje y realice los cambios necesarios para mantenerse seguro.</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="font-size: 12px; color: #777;">Este es un mensaje automático, por favor no respondas a este correo.</p>
        </div>
      `,
    };
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(mailOptions);
  } catch (error) {
    console.error("Error al enviar correo de verificación:", error);
    throw error;
  }
};
export const sendEmailChangeLink = async (
  currentEmail: string,
  token: string,
  newEmail: string,
) => {
  // const mailer = nodemailer.createTransport({
  //   service: "gmail",
  //   auth: {
  //     user: process.env.USER_GMAIL,
  //     pass: process.env.PASS_APP_GMAIL,
  //   },
  // });

  const verificationLink = `${process.env.API_URL}/api/verify-email-change/${token}`;

  // const mailOptions = {
  //   from: `ResguardYKeys <${process.env.USER_GMAIL}>`,
  //   to: currentEmail,
  //   subject: "Confirmación de cambio de email",
  //   html: `
  //       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
  //           <h2 style="color: #1DB954;">Confirmar cambio de email</h2>
  //           <p>Hemos recibido una solicitud para cambiar el email asociado a tu cuenta de <strong>${currentEmail}</strong> a <strong>${newEmail}</strong>.</p>
  //
  //           <p style="margin: 25px 0;">
  //               <a href="${verificationLink}"
  //                  style="display: inline-block; padding: 12px 24px; background-color: #1DB954; color: white;
  //                         text-decoration: none; border-radius: 5px; font-weight: bold;">
  //                   Confirmar cambio de email
  //               </a>
  //           </p>
  //
  //           <p>Este enlace expirará en <strong>10 minutos</strong>. Si no realizas la acción, el cambio será cancelado automáticamente.</p>
  //
  //           <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
  //               <p>Si no solicitaste este cambio, por favor <a href="mailto:soporte@resguardykeys.com" style="color: #1DB954;">contacta a soporte</a> inmediatamente.</p>
  //               <p>Este es un mensaje automático, por favor no respondas a este correo.</p>
  //           </div>
  //       </div>
  //       `,
  // };
  const sendSmtpEmail = {
    sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
    to: [{ email: currentEmail }],
    subject: "Confirmación de cambio de email",
    htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <h2 style="color: #1DB954;">Confirmar cambio de email</h2>
            <p>Hemos recibido una solicitud para cambiar el email asociado a tu cuenta de <strong>${currentEmail}</strong> a <strong>${newEmail}</strong>.</p>

            <p style="margin: 25px 0;">
                <a href="${verificationLink}"
                   style="display: inline-block; padding: 12px 24px; background-color: #1DB954; color: white;
                          text-decoration: none; border-radius: 5px; font-weight: bold;">
                    Confirmar cambio de email
                </a>
            </p>

            <p>Este enlace expirará en <strong>10 minutos</strong>. Si no realizas la acción, el cambio será cancelado automáticamente.</p>

            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
                <p>Si no solicitaste este cambio, por favor <a href="mailto:soporte@resguardykeys.com" style="color: #1DB954;">contacta a soporte</a> inmediatamente.</p>
                <p>Este es un mensaje automático, por favor no respondas a este correo.</p>
            </div>
        </div>
        `,
  };
  try {
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(mailOptions);
    console.log(`Correo de cambio de email enviado a: ${currentEmail}`);
    return true;
  } catch (error) {
    console.error("Error al enviar correo de cambio de email:", error);
    throw new Error("Error al enviar correo de verificación");
  }
};

export const sendEmailChangeConfirmation = async (
  oldEmail: string,
  newEmail: string,
) => {
  // const mailer = nodemailer.createTransport({
  //   service: "gmail",
  //   auth: {
  //     user: process.env.USER_GMAIL,
  //     pass: process.env.PASS_APP_GMAIL,
  //   },
  // });
  // const mailOptions = {
  //   from: `ResguardYKeys <${process.env.USER_GMAIL}>`,
  //   to: newEmail,
  //   subject: "Tu email ha sido actualizado",
  //   html: `
  //       <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
  //           <h2 style="color: #1DB954;">¡Cambio de email completado!</h2>
  //           <p>El email asociado a tu cuenta ha sido cambiado exitosamente de <strong>${oldEmail}</strong> a <strong>${newEmail}</strong>.</p>
  //
  //           <p>A partir de ahora, todos los correos electrónicos de notificación serán enviados a esta nueva dirección.</p>
  //
  //           <div style="margin-top: 30px; padding: 15px; background-color: #f8f8f8; border-radius: 5px;">
  //               <p style="margin: 0;">¿No reconoces este cambio?</p>
  //               <p style="margin: 10px 0 0 0;">
  //                   <a href="mailto:soporte@resguardykeys.com" style="color: #1DB954;">Contacta a nuestro equipo de soporte</a>
  //                   inmediatamente.
  //               </p>
  //           </div>
  //
  //           <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
  //               <p>Este es un mensaje automático, por favor no respondas a este correo.</p>
  //           </div>
  //       </div>
  //       `,
  // };
  const sendSmtpEmail = {
    sender: { name: process.env.BREVO_FROM_NAME!, email: process.env.BREVO_FROM_EMAIL! },
    to: [{ email: newEmail }],
    subject: "Tu email ha sido actualizado",
    htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
            <h2 style="color: #1DB954;">¡Cambio de email completado!</h2>
            <p>El email asociado a tu cuenta ha sido cambiado exitosamente de <strong>${oldEmail}</strong> a <strong>${newEmail}</strong>.</p>

            <p>A partir de ahora, todos los correos electrónicos de notificación serán enviados a esta nueva dirección.</p>

            <div style="margin-top: 30px; padding: 15px; background-color: #f8f8f8; border-radius: 5px;">
                <p style="margin: 0;">¿No reconoces este cambio?</p>
                <p style="margin: 10px 0 0 0;">
                    <a href="mailto:soporte@resguardykeys.com" style="color: #1DB954;">Contacta a nuestro equipo de soporte</a>
                    inmediatamente.
                </p>
            </div>

            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
                <p>Este es un mensaje automático, por favor no respondas a este correo.</p>
            </div>
        </div>
        `,
  };
  try {
    await client.transactionalEmails.sendTransacEmail(sendSmtpEmail);
    // await mailer.sendMail(mailOptions);
    console.log(`Correo de confirmación enviado a: ${newEmail}`);
  } catch (error) {
    console.error("Error al enviar correo de confirmación:", error);
  }
};
