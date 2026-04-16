module.exports = (req, res, next) => {
  if (req.user.group_id !== 2) {
    return res.status(403).json({ error: "Agency only" });
  }
  next();
};