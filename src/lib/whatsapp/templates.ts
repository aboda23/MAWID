export type WhatsAppTemplateName =
  | "booking_confirmation"
  | "appointment_reminder_24h"
  | "post_visit_thank_you";

export interface TemplatePayload {
  name: WhatsAppTemplateName;
  language: { code: "ar" | "en" };
  components: Array<{
    type: "body" | "button";
    sub_type?: "url" | "quick_reply";
    index?: string;
    parameters: Array<{ type: "text"; text: string }>;
  }>;
}

export function buildConfirmationTemplate(params: {
  customerName: string;
  businessName: string;
  serviceName: string;
  employeeName: string;
  dateTimeLabel: string;
  businessAddress: string;
  managementUrl: string;
}): TemplatePayload {
  return {
    name: "booking_confirmation",
    language: { code: "ar" },
    components: [
      {
        type: "body",
        parameters: [
          { type: "text", text: params.customerName },
          { type: "text", text: params.businessName },
          { type: "text", text: params.serviceName },
          { type: "text", text: params.employeeName },
          { type: "text", text: params.dateTimeLabel },
          { type: "text", text: params.businessAddress || params.businessName },
          { type: "text", text: params.managementUrl },
        ],
      },
    ],
  };
}

export function buildReminder24hTemplate(params: {
  customerName: string;
  businessName: string;
  serviceName: string;
  employeeName: string;
  dateTimeLabel: string;
  managementUrl: string;
}): TemplatePayload {
  return {
    name: "appointment_reminder_24h",
    language: { code: "ar" },
    components: [
      {
        type: "body",
        parameters: [
          { type: "text", text: params.customerName },
          { type: "text", text: params.businessName },
          { type: "text", text: params.serviceName },
          { type: "text", text: params.employeeName },
          { type: "text", text: params.dateTimeLabel },
          { type: "text", text: params.managementUrl },
        ],
      },
    ],
  };
}

export function buildThankYouTemplate(params: {
  customerName: string;
  businessName: string;
  reviewUrl?: string;
}): TemplatePayload {
  const parameters: Array<{ type: "text"; text: string }> = [
    { type: "text", text: params.customerName },
    { type: "text", text: params.businessName },
  ];
  if (params.reviewUrl) {
    parameters.push({ type: "text", text: params.reviewUrl });
  }
  return {
    name: "post_visit_thank_you",
    language: { code: "ar" },
    components: [
      {
        type: "body",
        parameters,
      },
    ],
  };
}
