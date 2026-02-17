import { z } from "zod";

export const zUpsTokenResponse = z.object({
  access_token: z.string(),
  token_type: z.string().optional(),
  expires_in: z.number()
});

const zUpsMoney = z.object({
  CurrencyCode: z.string(),
  MonetaryValue: z.string()
});

export const zUpsRatedShipment = z.object({
  Service: z.object({
    Code: z.string(),
    Description: z.string().optional()
  }),
  TotalCharges: zUpsMoney,
  GuaranteedDelivery: z
    .object({
      BusinessDaysInTransit: z.string().optional(),
      DeliveryByTime: z.string().optional()
    })
    .optional()
});

export const zUpsRateResponse = z.object({
  RateResponse: z.object({
    RatedShipment: z.union([z.array(zUpsRatedShipment), zUpsRatedShipment])
  })
});

export const zUpsErrorResponse = z.object({
  response: z.object({
    errors: z.array(
      z.object({
        code: z.string(),
        message: z.string()
      })
    )
  })
});

export type UpsRateResponse = z.infer<typeof zUpsRateResponse>;
export type UpsRatedShipment = z.infer<typeof zUpsRatedShipment>;
