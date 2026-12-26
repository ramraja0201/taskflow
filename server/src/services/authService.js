const prisma = require("../config/db");
const ApiError = require("../utils/ApiError");
const { hashPassword, comparePassword } = require("../utils/password");
const { signToken, publicUserSelect } = require("../utils/jwt");

async function registerUser({ name, email, password, jobTitle }) {
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists.");
  }

  const passwordHash = await hashPassword(password);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      jobTitle: jobTitle || null,
    },
    select: publicUserSelect,
  });

  const token = signToken({ sub: user.id, email: user.email });
  return { user, token };
}

async function loginUser({ email, password }) {
  const userWithHash = await prisma.user.findUnique({ where: { email } });

  // Use the same message whether email or password is wrong to avoid user enumeration
  if (!userWithHash) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const isPasswordValid = await comparePassword(password, userWithHash.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password.");
  }

  const { passwordHash: _removed, ...user } = userWithHash;
  const token = signToken({ sub: user.id, email: user.email });

  return { user, token };
}

async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  return user;
}

async function updateProfile(userId, updates) {
  return prisma.user.update({
    where: { id: userId },
    data: updates,
    select: publicUserSelect,
  });
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(404, "User not found.");
  }

  const isMatch = await comparePassword(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, "Current password is incorrect.");
  }

  const newHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: newHash },
  });
}

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  changePassword,
};
