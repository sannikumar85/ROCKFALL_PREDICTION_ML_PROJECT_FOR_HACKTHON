const twilio = require('twilio');

let twilioClient = null;

// Initialize Twilio client
const initTwilio = () => {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    console.log('✅ Twilio SMS service initialized');
  } else {
    console.log('⚠️  Twilio credentials not found. SMS functionality will be disabled.');
  }
};

// Check if SMS is available
const isSmsAvailable = () => {
  return twilioClient !== null;
};

// Send SMS alert
const sendSmsAlert = async (phoneNumber, message, alert) => {
  if (!isSmsAvailable()) {
    throw new Error('SMS service not available');
  }

  try {
    // Format phone number (ensure it starts with +)
    const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
    
    // Create SMS message with alert context
    const smsMessage = `🚨 ROCKFALL ALERT 🚨
Severity: ${alert.severity.toUpperCase()}
Location: ${alert.location?.name || 'Unknown'}
${message}
Time: ${new Date().toLocaleString()}

View details: ${process.env.CLIENT_URL}/alerts/${alert._id}`;

    const result = await twilioClient.messages.create({
      body: smsMessage,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone
    });

    console.log(`SMS sent successfully to ${phoneNumber}:`, result.sid);
    return {
      success: true,
      messageId: result.sid,
      status: result.status
    };
  } catch (error) {
    console.error('Error sending SMS:', error);
    throw error;
  }
};

// Send verification SMS
const sendVerificationSms = async (phoneNumber, code) => {
  if (!isSmsAvailable()) {
    throw new Error('SMS service not available');
  }

  try {
    const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
    
    const message = `Your Rockfall Prediction System verification code is: ${code}. This code will expire in 10 minutes.`;

    const result = await twilioClient.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone
    });

    console.log(`Verification SMS sent to ${phoneNumber}:`, result.sid);
    return {
      success: true,
      messageId: result.sid,
      status: result.status
    };
  } catch (error) {
    console.error('Error sending verification SMS:', error);
    throw error;
  }
};

// Send notification SMS
const sendNotificationSms = async (phoneNumber, title, message) => {
  if (!isSmsAvailable()) {
    throw new Error('SMS service not available');
  }

  try {
    const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+${phoneNumber}`;
    
    const smsMessage = `${title}

${message}

Rockfall Prediction System`;

    const result = await twilioClient.messages.create({
      body: smsMessage,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: formattedPhone
    });

    console.log(`Notification SMS sent to ${phoneNumber}:`, result.sid);
    return {
      success: true,
      messageId: result.sid,
      status: result.status
    };
  } catch (error) {
    console.error('Error sending notification SMS:', error);
    throw error;
  }
};

// Validate phone number format
const validatePhoneNumber = (phoneNumber) => {
  // Basic phone number validation (E.164 format)
  const phoneRegex = /^\+?[1-9]\d{1,14}$/;
  return phoneRegex.test(phoneNumber);
};

// Format phone number to E.164 format
const formatPhoneNumber = (phoneNumber) => {
  // Remove all non-digit characters except +
  let formatted = phoneNumber.replace(/[^\d+]/g, '');
  
  // Add + if not present
  if (!formatted.startsWith('+')) {
    formatted = '+' + formatted;
  }
  
  return formatted;
};

// Get delivery status of SMS
const getSmsStatus = async (messageId) => {
  if (!isSmsAvailable()) {
    throw new Error('SMS service not available');
  }

  try {
    const message = await twilioClient.messages(messageId).fetch();
    return {
      status: message.status,
      errorCode: message.errorCode,
      errorMessage: message.errorMessage,
      dateSent: message.dateSent,
      dateUpdated: message.dateUpdated
    };
  } catch (error) {
    console.error('Error fetching SMS status:', error);
    throw error;
  }
};

module.exports = {
  initTwilio,
  isSmsAvailable,
  sendSmsAlert,
  sendVerificationSms,
  sendNotificationSms,
  validatePhoneNumber,
  formatPhoneNumber,
  getSmsStatus
};