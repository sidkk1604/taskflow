from db import get_connection

try:
    conn = get_connection()

    print("PostgreSQL connected successfully!")

    cur = conn.cursor()
    cur.execute("SELECT current_database();")

    print("Database:", cur.fetchone()[0])

    cur.close()
    conn.close()

except Exception as error:
    print("Database connection failed:", error)
