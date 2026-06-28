import sqlite3

conn = sqlite3.connect('pokeprice.db')

# Create password_resets table
conn.execute("""
CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    used_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
)
""")

# We don't necessarily need to drop the reset_token columns from users table in SQLite, 
# as it's not straightforward. SQLAlchemy will just ignore them since they are not in the model anymore.
# We will just leave them as dormant columns.

conn.commit()
print("Migration successful: password_resets table created.")
conn.close()
