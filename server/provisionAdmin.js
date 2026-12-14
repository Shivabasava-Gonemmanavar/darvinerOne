import bcrypt from "bcryptjs";
import { z } from "zod";

export async function provisionAdmin(connection, email, password) {
  const config = z
    .object({
      email: z.email().transform((value) => value.toLowerCase()),
      password: z.string().min(12).max(72),
    })
    .parse({ email, password });
  const passwordHash = await bcrypt.hash(config.password, 12);
  await connection.beginTransaction();
  try {
    const [existing] = await connection.execute(
      "SELECT id,role FROM employees WHERE email=? FOR UPDATE",
      [config.email],
    );
    if (existing[0] && existing[0].role !== "Admin") {
      throw new Error(
        "The configured admin email belongs to a non-admin employee",
      );
    }
    let id = existing[0]?.id;
    if (!id) {
      const [legacy] = await connection.execute(
        "SELECT id FROM employees WHERE id='EMP001' AND email='shiva@company.com' AND role='Admin' FOR UPDATE",
      );
      id = legacy[0]?.id;
    }
    if (id) {
      await connection.execute(
        "UPDATE employees SET email=?,password_hash=?,status='Active' WHERE id=?",
        [config.email, passwordHash, id],
      );
      await connection.execute("DELETE FROM sessions WHERE employee_id=?", [
        id,
      ]);
    } else {
      await connection.execute(
        "INSERT INTO employees(id,name,department,role,email,password_hash,status,balance) VALUES ('ADMIN001','Administrator','Administration','Admin',?,?,'Active',18)",
        [config.email, passwordHash],
      );
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  }
}
