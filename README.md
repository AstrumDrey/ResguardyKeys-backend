# ResguardYKeys — Backend API

![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js)
![TypeScript](https://img.shields.io/badge/TypeScript-7.0-3178C6?logo=typescript)
![Express](https://img.shields.io/badge/Express-5.2-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb)
![Docker](https://img.shields.io/badge/Docker-Multi--stage-2496ED?logo=docker)
![License](https://img.shields.io/badge/License-ISC-blue)

## Descripción

API REST para un gestor de contraseñas seguro. Autenticación mediante PIN numérico + OTP por correo electrónico como segundo factor. Las contraseñas almacenadas se cifran con AES-256-GCM antes de persistir en MongoDB.

## Stack Tecnológico

| Tecnología         | Versión | Propósito                 |
| ------------------ | ------- | ------------------------- |
| Node.js            | >=20    | Runtime                   |
| TypeScript         | ^7.0.2  | Lenguaje                  |
| Express            | ^5.2.1  | Framework web             |
| Mongoose           | ^9.8.0  | ODM para MongoDB          |
| jsonwebtoken       | ^9.0.3  | Tokens JWT                |
| bcrypt             | ^6.0.0  | Hashing de PIN            |
| crypto (nativo)    | —       | Cifrado AES-256-GCM       |
| nodemailer         | ^9.0.3  | Envío de correos SMTP     |
| helmet             | ^8.3.0  | Seguridad en headers HTTP |
| express-rate-limit | ^7.5.0  | Límite de peticiones      |

## Estructura del Proyecto

```
Backend/
├── server.ts                # Entry point — configura Express, middlewares globales, conexión a MongoDB
├── database.ts              # Conexión a MongoDB Atlas mediante Mongoose (timeout 10s)
├── api/
│   ├── routes/rutas_api.ts  # Definición de rutas (26 endpoints) con middlewares y rate limiters
│   └── api_functions.ts     # Lógica de negocio — handlers de cada endpoint
├── middlewares/
│   ├── middleware.ts         # Auth middleware: verifica JWT Bearer token, inyecta userId en request
│   ├── mailer.ts            # 5 funciones de envío de email (verificación, OTP, cambio PIN/email)
│   └── rateLimiter.ts       # 4 rate limiters: auth, register, OTP, general
├── models_mongoDB/
│   ├── UserModel.ts         # Schema Usuario: email, PIN (bcrypt hasheado), lockout, refresh token
│   ├── PasswordModel.ts     # Schema Contraseña: cifrado AES-256-GCM automático en pre-save
│   └── OTPModel.ts          # Schema OTP: código (bcrypt hasheado), expiración, userId
├── Dockerfile               # Build multi-etapa con node:24-slim
├── tsconfig.json            # target ES2024, CommonJS, strict mode
└── package.json
```

## API Endpoints

### Autenticación

| Método | Ruta                           | Auth | Rate Limit      | Descripción                                |
| ------ | ------------------------------ | ---- | --------------- | ------------------------------------------ |
| POST   | `/api/register`                | No   | Register (20/h) | Registrar nuevo usuario                    |
| POST   | `/api/login`                   | No   | Auth (20/15min) | Login con email + PIN, envía OTP           |
| POST   | `/api/verify-otp`              | No   | OTP (20/15min)  | Verificar OTP post-login, devuelve JWT     |
| POST   | `/api/resend-login-otp`        | No   | OTP             | Reenviar OTP de login                      |
| POST   | `/api/refresh-token`           | No   | General         | Refrescar JWT mediante refresh token       |
| POST   | `/api/send-verification-email` | No   | General         | Reenviar email de verificación de registro |
| POST   | `/api/verify-email/:token`     | No   | —               | Verificar email mediante token (POST)      |
| GET    | `/api/verify-email/:token`     | No   | —               | Verificar email mediante token (GET)       |

### Gestión de Contraseñas (requieren JWT)

| Método | Ruta                  | Auth | Rate Limit | Descripción                               |
| ------ | --------------------- | ---- | ---------- | ----------------------------------------- |
| POST   | `/api/createPassword` | JWT  | General    | Crear nueva entrada de contraseña         |
| GET    | `/api/getPasswords`   | JWT  | General    | Obtener todas las contraseñas del usuario |
| DELETE | `/api/passwords/:id`  | JWT  | General    | Eliminar una contraseña                   |
| PUT    | `/api/passwords/:id`  | JWT  | General    | Actualizar una contraseña                 |

### Gestión de Perfil (requieren JWT)

| Método | Ruta                             | Auth | Rate Limit      | Descripción                              |
| ------ | -------------------------------- | ---- | --------------- | ---------------------------------------- |
| POST   | `/api/request-pin-change`        | JWT  | Auth (20/15min) | Solicitar cambio de PIN                  |
| GET    | `/api/checkPinStatus`            | JWT  | —               | Verificar si puede cambiar el PIN        |
| PATCH  | `/api/change-pin`                | JWT  | —               | Cambiar el PIN                           |
| POST   | `/api/request-email-change`      | JWT  | Auth            | Solicitar cambio de email                |
| GET    | `/api/check-email-status`        | JWT  | —               | Verificar estado del cambio de email     |
| POST   | `/api/resend-email-verification` | JWT  | —               | Reenviar verificación de cambio de email |
| PATCH  | `/api/change-username`           | JWT  | —               | Cambiar nombre de usuario                |
| POST   | `/api/verify-otpAuth`            | JWT  | OTP             | Verificar OTP estando autenticado        |

### Recuperación (sin auth)

| Método | Ruta                              | Auth | Rate Limit | Descripción                                 |
| ------ | --------------------------------- | ---- | ---------- | ------------------------------------------- |
| POST   | `/api/request-pin-forgotten`      | No   | Auth       | Solicitar cambio de PIN olvidado            |
| PATCH  | `/api/change-pin-public`          | No   | OTP        | Cambiar PIN mediante código de recuperación |
| GET    | `/api/verify-pin-change/:token`   | No   | —          | Verificar cambio de PIN por enlace          |
| POST   | `/api/verify-recovery-code`       | No   | OTP        | Verificar código de recuperación            |
| GET    | `/api/verify-email-change/:token` | No   | —          | Verificar cambio de email por enlace        |

## Diagrama de Flujo: Autenticación

```mermaid
flowchart TD
    A[Registro: email + PIN] --> B[Email de verificación enviado]
    B --> C[Usuario verifica email mediante enlace]
    C --> D[Login: email + PIN]
    D -- PIN inválido --> E[¿5 intentos fallidos?]
    E -- No --> D
    E -- Sí --> F[Cuenta bloqueada 1 hora]
    D -- PIN válido --> G[OTP de 6 dígitos enviado al email]
    G --> H[Usuario ingresa OTP]
    H -- OTP válido --> I[JWT + Refresh Token]
    H -- OTP expirado/inválido --> G
    I --> J[Sesión iniciada]

    J --> K[Acceso a endpoints protegidos]
    K -- Token expirado --> L[Refresh Token]
    L -- Válido --> M[Nuevo JWT + Refresh Token rotado]
    L -- Inválido --> N[Cerrar sesión]
    M --> K
```

## Seguridad

- **PIN:** hasheado con bcrypt, no se almacena en texto plano
- **Validación de PIN:** mínimo 6 dígitos, prohibidos secuencias y dígitos repetidos
- **Contraseñas almacenadas:** cifradas con AES-256-GCM
- **JWT:** expiración de 1 hora, renovación mediante refresh token con rotación
- **Refresh token:** hasheado con bcrypt, rotación en cada uso
- **OTP:** códigos de 6 dígitos, expiración en 5 minutos
- **Rate limiting:** 4 configuraciones independientes (auth, register, OTP, general)
- **Headers HTTP:** Helmet con CSP personalizada
- **Bloqueo de cuenta:** tras 5 intentos fallidos de inicio de sesión
- **Límite de payload:** 10KB en body JSON
