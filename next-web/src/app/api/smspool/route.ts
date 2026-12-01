import { NextResponse } from "next/server";
import { fetchSmsPool } from "./client";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, apiKey, ...data } = body;

    if (!apiKey) {
      return NextResponse.json(
        { error: "API Key is required" },
        { status: 400 },
      );
    }

    if (!action) {
      return NextResponse.json(
        { error: "Action is required" },
        { status: 400 },
      );
    }

    let result;

    switch (action) {
      case "balance":
        result = await fetchSmsPool("/request/balance", apiKey, "POST");
        break;

      case "countries":
        result = await fetchSmsPool("/country/retrieve_all", apiKey, "POST");
        break;

      case "services":
        result = await fetchSmsPool("/service/retrieve_all", apiKey, "POST");
        break;

      case "purchase":
        if (!data.country || !data.service) {
           return NextResponse.json({ error: "Country and Service are required for purchase" }, { status: 400 });
        }
        result = await fetchSmsPool("/purchase/sms", apiKey, "POST", {
          country: data.country,
          service: data.service,
          pricing_option: "0", // 0 for cheapest
        });
        break;

      case "check":
        if (!data.orderid) {
           return NextResponse.json({ error: "Order ID is required for check" }, { status: 400 });
        }
        result = await fetchSmsPool("/sms/check", apiKey, "POST", {
          orderid: data.orderid,
        });
        break;
        
      case "cancel":
        if (!data.orderid) {
           return NextResponse.json({ error: "Order ID is required to cancel" }, { status: 400 });
        }
        result = await fetchSmsPool("/sms/cancel", apiKey, "POST", {
          orderid: data.orderid,
        });
        break;

      default:
        return NextResponse.json(
          { error: "Unknown action" },
          { status: 400 },
        );
    }

    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error("SMSPool API Error:", error);
    const message = error instanceof Error ? error.message : "SMSPool Request Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
