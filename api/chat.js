const { chatHandler } = require("../server");
module.exports = async (req, res) => {
  if (typeof req.body === "string") {
    try { req.body = JSON.parse(req.body); } catch { req.body = {}; }
  }
  return chatHandler(req, res);
};
