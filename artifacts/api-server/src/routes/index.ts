import { Router, type IRouter } from "express";
import healthRouter from "./health";
import predictRouter from "./predict";
import auditRouter from "./audit";
import fairnessRouter from "./fairness";
import modelRouter from "./model";

const router: IRouter = Router();

router.use(healthRouter);
router.use(predictRouter);
router.use(auditRouter);
router.use(fairnessRouter);
router.use(modelRouter);

export default router;
