"use server";

import { prisma } from "@/lib/prisma";
import { onboardStaffSchema } from "@/lib/validations";
import { generateStaffId } from "@/lib/utils";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";

export async function onboardStaff(formData: any) {
  try {
    const validated = onboardStaffSchema.parse(formData);
    const hashedPassword = await bcrypt.hash(validated.password || "Teacher123!", 10);

    const staffCount = await prisma.staff.count();
    const staffId = generateStaffId(staffCount + 1);

    const result = await prisma.$transaction(async (tx: any) => {
      const existingUser = await tx.user.findUnique({
        where: { email: validated.email },
      });

      if (existingUser) {
        throw new Error("A user with this email address already exists.");
      }

      const user = await tx.user.create({
        data: {
          name: validated.name,
          email: validated.email,
          password: hashedPassword,
          role: validated.role as any,
        },
      });

      const staff = await tx.staff.create({
        data: {
          userId: user.id,
          staffId,
          department: validated.department,
          designation: validated.designation,
          dateOfJoining: new Date(validated.dateOfJoining),
          qualifications: validated.qualifications,
          specialization: validated.specialization,
        },
        include: { user: true },
      });

      return staff;
    });

    revalidatePath("/admin/staff");

    return {
      success: true,
      message: `Staff member ${result.user.name} onboarded with Employee ID ${result.staffId}.`,
      data: result,
    };
  } catch (error: any) {
    return { success: false, error: error.message || "Failed to onboard staff." };
  }
}

export async function getStaffList() {
  try {
    const staff = await prisma.staff.findMany({
      include: {
        user: true,
        classManaged: true,
      },
      orderBy: { user: { name: "asc" } },
    });
    return { success: true, data: staff };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
