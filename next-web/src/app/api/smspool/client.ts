// SMSPool API Client Utility

const BASE_URL = "https://api.smspool.net";

export async function fetchSmsPool(
  endpoint: string,
  apiKey: string,
  method = "POST",
  bodyData?: Record<string, string>,
) {
  if (!apiKey) {
    throw new Error("API Key is required");
  }

  const url = new URL(`${BASE_URL}${endpoint}`);

  const formData = new URLSearchParams();
  formData.append("key", apiKey);
  if (bodyData) {
    for (const [key, value] of Object.entries(bodyData)) {
      formData.append(key, value);
    }
  }

  // According to SMSPool docs, most endpoints prefer POST with form data
  const reqInit: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    cache: "no-store",
  };

  if (method === "POST") {
    reqInit.body = formData.toString();
  } else if (method === "GET") {
    // For GET requests, append to URL
    for (const [key, value] of Object.entries(bodyData || {})) {
      url.searchParams.append(key, value);
    }
    url.searchParams.append("key", apiKey);
    delete reqInit.headers;
  }

  const response = await fetch(url.toString(), reqInit);
  const text = await response.text();

  let data;
  try {
    data = JSON.parse(text);
  } catch (e) {
    console.error("SMSPool Parse Error:", text);
    throw new Error("Invalid JSON response from SMSPool");
  }

  // SMSPool sometimes returns success: 0 for errors with a message
  if (data.success === 0) {
    throw new Error(data.message || "SMSPool API Error");
  }
  // Some endpoints return 'type: "error"' instead of success: 0
  if (data.type === "error") {
     throw new Error(data.message || "SMSPool API Error");
  }

  return data;
}
