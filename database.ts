import mongoose from "mongoose";

const connectionDB = async () => {
  try {
    await mongoose.connect(process.env.DATABASE_URL!, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log("Conexión a MongoDB establecida");
  } catch (error) {
    console.error("Error al conectar a MongoDB:", error);
    process.exit(1);
  }
};

export default connectionDB;
