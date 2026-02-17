import express from "express";
import { buildRateService } from "./bootstrap";
import { toErrorResponse } from "./errors/types";

const app = express();
const rateService = buildRateService();

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/rates", async (req, res) => {
  try {
    const body = req.body ?? {};
    const { carrier, ...rateRequest } = body as { carrier?: string };
    const quotes = await rateService.getRates(rateRequest, carrier);
    res.json({ quotes });
  } catch (error) {
    const { status, body } = toErrorResponse(error);
    res.status(status).json(body);
  }
});

export default app;
