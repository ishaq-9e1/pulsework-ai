const cloud = require("cloudinary").v2;

function client() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!cloud_name || !api_key || !api_secret) throw new Error("Configure Cloudinary in backend/.env");
  cloud.config({ cloud_name, api_key, api_secret, secure: true });
  return cloud.uploader;
}

function upload(buffer, publicId) {
  return new Promise((resolve, reject) => {
    client().upload_stream({
      public_id: publicId, overwrite: false, resource_type: "image", allowed_formats: ["jpg", "jpeg", "png", "webp"],
    }, (error, result) => {
      if (error?.http_code === 401) {
        const failure = new Error("Cloudinary rejected the upload credentials.");
        failure.code = "CLOUDINARY_AUTH_FAILED";
        return reject(failure);
      }
      if (error || result?.public_id !== publicId || !result?.secure_url?.startsWith("https://"))
        return reject(new Error("Cloudinary image upload failed"));
      resolve(result.secure_url);
    }).end(buffer);
  });
}

async function destroy(publicId) {
  const result = await client().destroy(publicId, { resource_type: "image", invalidate: true });
  if (!["ok", "not found"].includes(result?.result)) throw new Error("Cloudinary image removal failed");
}
module.exports = { upload, destroy };
