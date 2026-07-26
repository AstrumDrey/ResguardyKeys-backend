import { Response, Request, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const getSecretKey = () => process.env.SECRET_KEY!;

interface CustomRequest extends Request {
    userId?: string;
}

export const authMiddleware = (req: CustomRequest, res: Response, next: NextFunction): void => {
    const token = req.header('Authorization')?.split(' ')[1];

    if (!token) {
        res.status(401).json({ message: 'No hay token' });
        return;
    }

    try {
        const decoded = jwt.verify(token, getSecretKey()) as { userId: string };

        if (!decoded.userId) {
            res.status(401).json({ message: 'Token inválido' });
            return;
        }

        req.userId = decoded.userId;
        next();
    } catch (error) {
        res.status(401).json({ message: 'Token inválido' });
    }
};
