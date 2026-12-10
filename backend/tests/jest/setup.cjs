const { randomBytes } = require("node:crypto");
process.env.NODE_ENV = "test";
process.env.LOG_ENABLED = "false";
process.env.EMPLOYEE_STORAGE = "mongo";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
// Tests never read backend/.env or use real Cloudinary credentials.
delete process.env.MONGODB_URI;
jest.mock("../../config/cloudinary", () => ({ upload: jest.fn(), destroy: jest.fn() }));
