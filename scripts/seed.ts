import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database with sample data...')

  // Create companies matching the uploaded payroll files
  const company1 = await prisma.company.upsert({
    where: { code: '13540' },
    create: { code: '13540', name: 'Goethe Hotel Münster GmbH', description: 'Hotel operations - Münster' },
    update: {},
  })

  const company2 = await prisma.company.upsert({
    where: { code: '15850' },
    create: { code: '15850', name: 'NPL Hotelbetriebsgesellschaft mbH', description: 'Hotel operations - NPL' },
    update: {},
  })

  const company3 = await prisma.company.upsert({
    where: { code: 'TIHA' },
    create: { code: 'TIHA', name: 'Trip Inn Hotel Aschaffenburg GmbH', description: 'Bank account: DE14510500150159046358' },
    update: {},
  })

  const company4 = await prisma.company.upsert({
    where: { code: 'TIMS' },
    create: { code: 'TIMS', name: 'Trip Inn Management & Service GmbH', description: 'Bank account: DE42510500150159056233' },
    update: {},
  })

  console.log(`Companies: ${company1.name}, ${company2.name}, ${company3.name}, ${company4.name}`)

  // Create a demo admin user
  await prisma.user.upsert({
    where: { email: 'admin@payrollsync.local' },
    create: {
      email: 'admin@payrollsync.local',
      name: 'Admin User',
      role: 'admin',
      password: '$2b$10$K7L/7Ku.gCCl/5GJKiYbQeY.Iy5w4wQqm3hKPl8fEIDLbBqfnOdXa', // "admin123"
    },
    update: {},
  })

  console.log('Admin user created: admin@payrollsync.local / admin123')
  console.log('Database seeded successfully!')
}

main().then(() => prisma.$disconnect()).catch(e => { console.error(e); prisma.$disconnect(); process.exit(1) })
