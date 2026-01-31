// MongoDB initialization script for Rockfall Detection System

// Switch to the application database
db = db.getSiblingDB('rockfall_prediction');

// Create application user
db.createUser({
  user: 'rockfall_app',
  pwd: 'rockfall_app_password_change_in_production',
  roles: [
    {
      role: 'readWrite',
      db: 'rockfall_prediction'
    }
  ]
});

// Create collections with validation schemas
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['firstName', 'lastName', 'email', 'password', 'role'],
      properties: {
        firstName: {
          bsonType: 'string',
          description: 'First name is required and must be a string'
        },
        lastName: {
          bsonType: 'string',
          description: 'Last name is required and must be a string'
        },
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
          description: 'Email must be a valid email address'
        },
        role: {
          enum: ['admin', 'operator', 'viewer'],
          description: 'Role must be admin, operator, or viewer'
        },
        isActive: {
          bsonType: 'bool',
          description: 'Active status must be boolean'
        }
      }
    }
  }
});

db.createCollection('predictions', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['imagePath', 'uploadedBy', 'result'],
      properties: {
        imagePath: {
          bsonType: 'string',
          description: 'Image path is required'
        },
        result: {
          enum: ['rockfall_detected', 'no_rockfall', 'uncertain'],
          description: 'Result must be a valid prediction result'
        },
        confidence: {
          bsonType: 'double',
          minimum: 0,
          maximum: 1,
          description: 'Confidence must be between 0 and 1'
        }
      }
    }
  }
});

db.createCollection('alerts', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'severity', 'status'],
      properties: {
        title: {
          bsonType: 'string',
          description: 'Title is required'
        },
        severity: {
          enum: ['low', 'medium', 'high', 'critical'],
          description: 'Severity must be low, medium, high, or critical'
        },
        status: {
          enum: ['active', 'acknowledged', 'resolved'],
          description: 'Status must be active, acknowledged, or resolved'
        }
      }
    }
  }
});

db.createCollection('sensordata');

// Create indexes for performance
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ role: 1 });
db.users.createIndex({ isActive: 1 });

db.predictions.createIndex({ uploadedBy: 1 });
db.predictions.createIndex({ createdAt: -1 });
db.predictions.createIndex({ result: 1 });
db.predictions.createIndex({ confidence: -1 });

db.alerts.createIndex({ severity: 1 });
db.alerts.createIndex({ status: 1 });
db.alerts.createIndex({ createdAt: -1 });
db.alerts.createIndex({ 'location.coordinates': '2dsphere' });

db.sensordata.createIndex({ sensorId: 1 });
db.sensordata.createIndex({ timestamp: -1 });
db.sensordata.createIndex({ 'location.coordinates': '2dsphere' });

// Insert default admin user
db.users.insertOne({
  firstName: 'System',
  lastName: 'Administrator',
  email: 'admin@rockfall-system.com',
  password: '$2b$10$8fVgOfFZhGZqGw3KF8jb5.rJ8EuJ5i4rjbB5K5X5tK5oK5K5K5K5K', // Hash of 'admin123' - change in production
  role: 'admin',
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date()
});

print('Database initialization completed successfully');