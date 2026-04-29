import { Router, type IRouter } from "express";
import { MODEL_INFO } from "../lib/modelInfo.js";

const router: IRouter = Router();

router.get("/model-info", (_req, res) => {
  res.json(MODEL_INFO);
});

export default router;
