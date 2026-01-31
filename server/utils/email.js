const nodemailer = require('nodemailer');

// Create email transporter
const createTransporter = () => {
  return nodemailer.createTransporter({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

// Send welcome email
const sendWelcomeEmail = async (email, name) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"Rockfall Prediction System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Welcome to Rockfall Prediction System',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Welcome to Rockfall Prediction System</h2>
          <p>Dear ${name},</p>
          <p>Welcome to the Rockfall Prediction System! Your account has been successfully created.</p>
          <p>Our AI-powered system helps predict rockfall risks in open-pit mines using advanced machine learning algorithms.</p>
          
          <div style="background-color: #f3f4f6; padding: 20px; margin: 20px 0; border-radius: 8px;">
            <h3 style="color: #374151; margin-top: 0;">Getting Started:</h3>
            <ul style="color: #4b5563;">
              <li>Upload drone imagery or sensor data for analysis</li>
              <li>View real-time risk assessments on your dashboard</li>
              <li>Set up alert preferences for notifications</li>
              <li>Monitor sensor networks and historical trends</li>
            </ul>
          </div>
          
          <p>If you have any questions, please don't hesitate to contact our support team.</p>
          
          <p style="margin-top: 30px;">
            Best regards,<br>
            <strong>Rockfall Prediction Team</strong>
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
          <p style="font-size: 12px; color: #6b7280;">
            This email was sent from the Rockfall Prediction System. If you didn't sign up for this service, please ignore this email.
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Welcome email sent to ${email}`);
  } catch (error) {
    console.error('Error sending welcome email:', error);
    throw error;
  }
};

// Send password reset email
const sendPasswordResetEmail = async (email, name, resetUrl) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"Rockfall Prediction System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #dc2626;">Password Reset Request</h2>
          <p>Dear ${name},</p>
          <p>We received a request to reset your password for your Rockfall Prediction System account.</p>
          
          <div style="background-color: #fef2f2; border: 1px solid #fca5a5; padding: 20px; margin: 20px 0; border-radius: 8px;">
            <p style="margin: 0; color: #7f1d1d;">
              <strong>Security Notice:</strong> If you didn't request this password reset, please ignore this email. Your password will remain unchanged.
            </p>
          </div>
          
          <p>To reset your password, click the button below:</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Reset Password
            </a>
          </div>
          
          <p style="font-size: 14px; color: #6b7280;">
            Or copy and paste this URL into your browser:<br>
            <a href="${resetUrl}">${resetUrl}</a>
          </p>
          
          <p style="font-size: 14px; color: #ef4444;">
            <strong>Important:</strong> This link will expire in 30 minutes for security reasons.
          </p>
          
          <p style="margin-top: 30px;">
            Best regards,<br>
            <strong>Rockfall Prediction Team</strong>
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Password reset email sent to ${email}`);
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw error;
  }
};

// Send alert email
const sendAlertEmail = async (email, name, alert) => {
  try {
    const transporter = createTransporter();
    
    const severityColors = {
      low: '#10b981',
      medium: '#f59e0b',
      high: '#ef4444',
      critical: '#dc2626'
    };
    
    const severityBgColors = {
      low: '#ecfdf5',
      medium: '#fffbeb',
      high: '#fef2f2',
      critical: '#fef2f2'
    };

    const mailOptions = {
      from: `"Rockfall Alert System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `🚨 ${alert.severity.toUpperCase()} Alert: ${alert.title}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: ${severityBgColors[alert.severity]}; border-left: 4px solid ${severityColors[alert.severity]}; padding: 20px; margin-bottom: 20px;">
            <h2 style="color: ${severityColors[alert.severity]}; margin: 0 0 10px 0;">
              🚨 ${alert.severity.toUpperCase()} ALERT
            </h2>
            <h3 style="margin: 0; color: #374151;">${alert.title}</h3>
          </div>
          
          <p>Dear ${name},</p>
          <p>A ${alert.severity} priority alert has been triggered in the Rockfall Prediction System.</p>
          
          <div style="background-color: #f9fafb; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h4 style="margin-top: 0; color: #374151;">Alert Details:</h4>
            <ul style="color: #4b5563; line-height: 1.6;">
              <li><strong>Type:</strong> ${alert.type.replace('_', ' ').toUpperCase()}</li>
              <li><strong>Location:</strong> ${alert.location?.name || 'Unknown'}</li>
              <li><strong>Time:</strong> ${new Date(alert.createdAt).toLocaleString()}</li>
              ${alert.data?.riskLevel ? `<li><strong>Risk Level:</strong> ${alert.data.riskLevel.toUpperCase()}</li>` : ''}
              ${alert.data?.confidence ? `<li><strong>Confidence:</strong> ${Math.round(alert.data.confidence * 100)}%</li>` : ''}
            </ul>
          </div>
          
          <div style="background-color: #fffbeb; border: 1px solid #fed7aa; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0; color: #92400e;">
              <strong>Message:</strong> ${alert.message}
            </p>
          </div>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.CLIENT_URL}/dashboard/alerts/${alert._id}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              View Alert Details
            </a>
          </div>
          
          <p style="font-size: 14px; color: #6b7280;">
            Please take appropriate action based on your safety protocols.
          </p>
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
          <p style="font-size: 12px; color: #6b7280;">
            This is an automated alert from the Rockfall Prediction System. 
            To manage your alert preferences, <a href="${process.env.CLIENT_URL}/settings/notifications">click here</a>.
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Alert email sent to ${email} for alert ${alert._id}`);
  } catch (error) {
    console.error('Error sending alert email:', error);
    throw error;
  }
};

// Send email verification
const sendVerificationEmail = async (email, name, verificationUrl) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: `"Rockfall Prediction System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Email Address',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Verify Your Email Address</h2>
          <p>Dear ${name},</p>
          <p>Thank you for signing up for the Rockfall Prediction System! To complete your account setup, please verify your email address.</p>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verificationUrl}" style="background-color: #10b981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Verify Email Address
            </a>
          </div>
          
          <p style="font-size: 14px; color: #6b7280;">
            Or copy and paste this URL into your browser:<br>
            <a href="${verificationUrl}">${verificationUrl}</a>
          </p>
          
          <p style="font-size: 14px; color: #ef4444;">
            <strong>Important:</strong> This link will expire in 24 hours.
          </p>
          
          <p style="margin-top: 30px;">
            Best regards,<br>
            <strong>Rockfall Prediction Team</strong>
          </p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    console.log(`Verification email sent to ${email}`);
  } catch (error) {
    console.error('Error sending verification email:', error);
    throw error;
  }
};

module.exports = {
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendAlertEmail,
  sendVerificationEmail
};