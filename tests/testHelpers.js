import jwt from 'jsonwebtoken';

export const TEST_JWT_SECRET = 'test_jwt_secret_for_jest';

export const setupTestEnv = () => {
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  process.env.NODE_ENV = 'test';
};

export const signTestToken = (userId) => {
  return jwt.sign({ id: userId }, TEST_JWT_SECRET, { expiresIn: '1h' });
};

export const authCookie = (userId) => `token=${signTestToken(userId)}`;

/**
 * Creates a chainable Mongoose-like query mock supporting .select(), .populate(), and .sort().
 */
export const mockQuery = (result) => {
  const query = {
    select: () => query,
    populate: () => query,
    sort: () => Promise.resolve(result),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return query;
};
